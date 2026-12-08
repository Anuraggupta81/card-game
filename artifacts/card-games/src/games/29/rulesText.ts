const rulesText = [
  'Twenty-Nine is played clockwise by four people in two partnerships. South sits with North, and West sits with East.',
  'Use 32 cards from 7 through Ace in each suit. Rank from high to low: Jack, 9, Ace, 10, King, Queen, 8, 7. Jacks score 3 card points, Nines 2, Aces and Tens 1, and other cards 0.',
  'Deal four cards to each player. Starting with the player on the dealer’s left, call a contract from 16 to 28 points or pass. Three passes after a call end the auction; if all players pass, redeal. The highest contract caller secretly chooses trump, then everyone receives four more cards.',
  'The player on the dealer’s left leads. Follow suit when possible. Before trump is revealed, only the led suit can win. The first player unable to follow may reveal trump; the contract caller must reveal if they are first to be unable to follow. Trumps win from that trick onward.',
  'After a post-reveal trick win, a player who holds the King and Queen of trump may declare Pair once. The contract team’s target drops by four, to a minimum of 16; the opposing team can raise it by four, to a maximum of 28.',
  'The contract team earns one game point for reaching its target and loses one if it misses. The optional double and redouble rule changes the result to two or four points. The optional last-trick rule adds one card point. Team scores move in opposite directions; a match ends at +6 or −6. All scores are points only.',
].join('\n\n');

export default rulesText;
export { rulesText as twentyNineRulesText };
