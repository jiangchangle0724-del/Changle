/** What one packet of AAC holds. */
const PACKET = 1024;

/**
 * A film's sound a packet at a time, for its encoder. Safari's engine on Linux (the one there is to look into) gives every
 * packet the time of the piece it was made from: given two and a half seconds at once, a hundred and seventeen packets were
 * all to be played at the same moment, and the last second of the film was silent. Whatever an iPhone does, this way each
 * has a time of its own. (Dec 31)
 */
export function* pieces(all: AudioBuffer) {
  for (let from = 0; from < all.length; from += PACKET) {
    const piece = new AudioBuffer({ numberOfChannels: all.numberOfChannels, length: Math.min(PACKET, all.length - from), sampleRate: all.sampleRate });
    for (let c = 0; c < all.numberOfChannels; c++) piece.copyToChannel(all.getChannelData(c).subarray(from, from + PACKET), c);
    yield piece;
  }
}
