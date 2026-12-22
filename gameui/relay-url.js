// The ONE place the PhonePad relay (the phone-as-controller Cloudflare worker) is named. Every game imports this;
// a rename of the relay is a one-line edit here (gameui/relay-url.test.mjs fails if any other game file spells it out).
export const PHONEPAD_RELAY = 'https://phonepad-relay.tami-play.workers.dev';
