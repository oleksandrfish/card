import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { SafeAreaView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";

type CardItem = {
  id: string;
  rank: string;
  symbol: string;
  family: string;
  accent: string;
  surface: string;
};

const CARD_DECK: CardItem[] = [
  {
    id: "spade-ace",
    rank: "A",
    symbol: "♠",
    family: "Spades",
    accent: "#1f2937",
    surface: "#ffffff",
  },
  {
    id: "heart-king",
    rank: "K",
    symbol: "♥",
    family: "Hearts",
    accent: "#b4232c",
    surface: "#fff7f8",
  },
  {
    id: "club-queen",
    rank: "Q",
    symbol: "♣",
    family: "Clubs",
    accent: "#155e4b",
    surface: "#f7fffb",
  },
  {
    id: "diamond-jack",
    rank: "J",
    symbol: "♦",
    family: "Diamonds",
    accent: "#d97706",
    surface: "#fffaf2",
  },
  {
    id: "star-ten",
    rank: "10",
    symbol: "★",
    family: "Star",
    accent: "#5b21b6",
    surface: "#faf7ff",
  },
  {
    id: "spark-seven",
    rank: "7",
    symbol: "✦",
    family: "Spark",
    accent: "#0f766e",
    surface: "#f3fffd",
  },
];

const VISIBLE_CARDS = 3;

function CardFace({ card }: { card: CardItem }) {
  return (
    <View style={[styles.cardFace, { backgroundColor: card.surface }]}>
      <View style={styles.cardCorner}>
        <Text style={[styles.rankText, { color: card.accent }]}>{card.rank}</Text>
        <Text style={[styles.cornerSymbol, { color: card.accent }]}>{card.symbol}</Text>
      </View>

      <View style={styles.cardCenter}>
        <Text style={[styles.centerSymbol, { color: card.accent }]}>{card.symbol}</Text>
      </View>

      <View style={[styles.cardCorner, styles.cardCornerBottom]}>
        <Text style={[styles.rankText, { color: card.accent }]}>{card.rank}</Text>
        <Text style={[styles.cornerSymbol, { color: card.accent }]}>{card.symbol}</Text>
      </View>
    </View>
  );
}

export default function App() {
  const { width, height } = useWindowDimensions();
  const [deck, setDeck] = useState(CARD_DECK);

  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const isAnimatingOut = useSharedValue(false);

  const threshold = Math.min(width * 0.25, 120);
  const travelDistance = Math.max(width, height) * 1.15;
  const cardWidth = Math.min(width - 72, 292);
  const cardHeight = Math.min(cardWidth * 1.48, height * 0.5);

  const dragProgress = useDerivedValue(() => {
    const distance = Math.hypot(translateX.value, translateY.value);
    return Math.min(distance / threshold, 1);
  }, [threshold]);

  const topCardStyle = useAnimatedStyle(() => {
    const rotate = interpolate(
      translateX.value,
      [-width / 2, 0, width / 2],
      [-16, 0, 16],
      Extrapolation.CLAMP,
    );

    return {
      transform: [
        { translateX: translateX.value },
        { translateY: translateY.value },
        { rotate: `${rotate}deg` },
      ],
    };
  }, [width]);

  const middleCardStyle = useAnimatedStyle(() => ({
    opacity: interpolate(dragProgress.value, [0, 1], [0.92, 1], Extrapolation.CLAMP),
    transform: [
      {
        translateY: interpolate(dragProgress.value, [0, 1], [20, 4], Extrapolation.CLAMP),
      },
      { scale: interpolate(dragProgress.value, [0, 1], [0.94, 0.98], Extrapolation.CLAMP) },
    ],
  }));

  const backCardStyle = useAnimatedStyle(() => ({
    opacity: interpolate(dragProgress.value, [0, 1], [0.8, 0.92], Extrapolation.CLAMP),
    transform: [
      {
        translateY: interpolate(dragProgress.value, [0, 1], [38, 16], Extrapolation.CLAMP),
      },
      { scale: interpolate(dragProgress.value, [0, 1], [0.88, 0.94], Extrapolation.CLAMP) },
    ],
  }));

  const resetTopCard = () => {
    translateX.value = 0;
    translateY.value = 0;
    isAnimatingOut.value = false;
  };

  const rotateDeck = () => {
    setDeck((currentDeck) => [...currentDeck.slice(1), currentDeck[0]]);
    resetTopCard();
  };

  const panGesture = Gesture.Pan()
    .onUpdate((event) => {
      if (isAnimatingOut.value) {
        return;
      }

      translateX.value = event.translationX;
      translateY.value = event.translationY;
    })
    .onEnd((event) => {
      if (isAnimatingOut.value) {
        return;
      }

      const distance = Math.hypot(event.translationX, event.translationY);

      if (distance < threshold) {
        translateX.value = withSpring(0, { damping: 14, stiffness: 170 });
        translateY.value = withSpring(0, { damping: 14, stiffness: 170 });
        return;
      }

      isAnimatingOut.value = true;

      const directionX =
        Math.abs(event.translationX) < 1
          ? event.velocityX >= 0
            ? 1
            : -1
          : event.translationX > 0
            ? 1
            : -1;

      const directionY =
        Math.abs(event.translationY) < 1 ? 0.25 : event.translationY / distance;

      translateX.value = withTiming(directionX * travelDistance, { duration: 240 });
      translateY.value = withTiming(directionY * travelDistance, { duration: 240 }, (finished) => {
        if (finished) {
          runOnJS(rotateDeck)();
        }
      });
    });

  const visibleCards = deck.slice(0, VISIBLE_CARDS);
  return (
    <GestureHandlerRootView style={styles.root}>
      <StatusBar style="light" />
      <SafeAreaView style={styles.safeArea}>
        <View style={[styles.table, { minHeight: cardHeight + 96 }]}>
          {[...visibleCards].reverse().map((card, reversedIndex) => {
            const stackIndex = visibleCards.length - reversedIndex - 1;
            const animatedStyle =
              stackIndex === 0 ? topCardStyle : stackIndex === 1 ? middleCardStyle : backCardStyle;

            const cardNode = (
              <Animated.View
                key={card.id}
                style={[
                  styles.cardShell,
                  animatedStyle,
                  {
                    width: cardWidth,
                    height: cardHeight,
                    zIndex: 20 - stackIndex,
                  },
                ]}
              >
                <CardFace card={card} />
              </Animated.View>
            );

            if (stackIndex === 0) {
              return (
                <GestureDetector gesture={panGesture} key={card.id}>
                  {cardNode}
                </GestureDetector>
              );
            }

            return cardNode;
          })}
        </View>
      </SafeAreaView>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#7f1d1d",
  },
  safeArea: {
    flex: 1,
    backgroundColor: "#991b1b",
    padding: 24,
  },
  table: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#b91c1c",
    borderRadius: 32,
    borderWidth: 4,
    borderColor: "#ef4444",
    overflow: "hidden",
  },
  cardShell: {
    position: "absolute",
    borderRadius: 24,
  },
  cardFace: {
    flex: 1,
    borderRadius: 24,
    borderWidth: 4,
    borderColor: "#f3f4f6",
    padding: 18,
    justifyContent: "space-between",
    boxShadow: "0px 18px 40px rgba(15, 23, 42, 0.22)",
    elevation: 10,
  },
  cardCorner: {
    width: 52,
    alignItems: "center",
    gap: 2,
  },
  cardCornerBottom: {
    alignSelf: "flex-end",
    transform: [{ rotate: "180deg" }],
  },
  rankText: {
    fontSize: 26,
    fontWeight: "800",
  },
  cornerSymbol: {
    fontSize: 24,
    fontWeight: "700",
  },
  cardCenter: {
    alignItems: "center",
    gap: 10,
  },
  centerSymbol: {
    fontSize: 76,
    fontWeight: "700",
  },
});
