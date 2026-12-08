const rulesText = [
  'Dehla Pakad is a four-player partnership game. South and North play together against West and East, with turns moving counter-clockwise.',
  'Use a standard 52-card deck ranked from Ace high down to 2. Only the four Tens are counted for the hand result.',
  'The dealer gives five cards to each player. Once trump is set, deal the remaining eight cards to each player. If nobody is unable to follow suit during the first five tricks, a played card sets trump before the remaining cards are dealt.',
  'There is no trump at the start. Follow suit if able. The first player who cannot follow makes the suit they play trump, and that suit applies to the same trick and the rest of the hand.',
  'Tricks build a shared centre pile. The same player must win two tricks in a row to collect it; a partner’s win does not count. The winner of the thirteenth trick takes any remaining pile.',
  'A team capturing three Tens wins the hand. The optional house rule also allows two Tens plus the last trick to win. Capturing all four Tens or winning seven hands in a row earns a Kot. Choose the Kot target in the lobby. If the dealer’s team wins, the deal moves to the dealer’s right; otherwise the same dealer deals again.',
  'The match ends when a team reaches its chosen Kot target. All results are stored locally and scoring uses points only.',
].join('\n\n');

export default rulesText;
export { rulesText as dehlaPakadRulesText };
