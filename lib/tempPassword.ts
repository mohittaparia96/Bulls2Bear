import 'server-only';
import crypto from 'node:crypto';

const WORDS = 'Bull Bear Nifty Sensex Delta Gamma Theta Vega Candle Hedge Rally Trend Index Option Future Margin Equity Yield Alpha Sigma'.split(' ');
/** Readable one-time password, e.g. Delta-Rally-Vega-4821!A3F0. The holder must change it at first login. */
export const tempPassword = () =>
  `${Array.from({ length: 3 }, () => WORDS[crypto.randomInt(WORDS.length)]).join('-')}-${crypto.randomInt(1000, 9999)}!${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
