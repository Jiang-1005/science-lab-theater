/* Classroom black/white pixels, a single parity bit, and simulated transmission only. */
(function (root, factory) {
  if (typeof module === 'object' && module && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else root.PixelParityCore = factory();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  const imageLength = 9;
  const frameLength = 10;
  const has = (object, index) => Object.prototype.hasOwnProperty.call(object, index);
  const freeze = Object.freeze;
  const error = (code, field, message) => freeze({ ok: false, code, field, message });

  function readBits(input, length, field) {
    if (typeof input !== 'string' && !Array.isArray(input)) {
      return error('invalid-bits', field, '请输入只包含 0、1 的位串或数字数组。');
    }
    if (input.length !== length) {
      return error('wrong-length', field, '这里必须恰有 ' + length + ' 位。');
    }
    const bits = [];
    for (let i = 0; i < length; i += 1) {
      if (typeof input === 'string') {
        const char = input[i];
        if (char !== '0' && char !== '1') return error('invalid-bit', field, '每一位必须恰好是 0 或 1。');
        bits.push(char === '1' ? 1 : 0);
      } else {
        if (!has(input, i)) return error('invalid-bit', field, '每一位必须恰好是 0 或 1，不能缺位。');
        const bit = input[i];
        if (bit !== 0 && bit !== 1) return error('invalid-bit', field, '每一位必须恰好是数字 0 或 1。');
        bits.push(bit === 1 ? 1 : 0);
      }
    }
    return freeze({ ok: true, bits: freeze(bits) });
  }

  const countOnes = (bits) => bits.reduce((ones, bit) => ones + bit, 0);
  const validMode = (mode) => mode === 'even' || mode === 'odd';
  const modeError = () => error('invalid-mode', 'mode', '请选择偶校验或奇校验。');

  // App calls encode for a draft preview and commits a fresh frozen result only on "发送".
  function encode(imageBits, mode = 'even') {
    if (!validMode(mode)) return modeError();
    const source = readBits(imageBits, imageLength, 'imageBits');
    if (!source.ok) return source;
    const parityBit = (countOnes(source.bits) % 2) ^ (mode === 'odd' ? 1 : 0);
    return freeze({
      ok: true,
      imageBits: source.bits,
      mode,
      parityBit,
      bits: freeze([...source.bits, parityBit])
    });
  }

  // The check bit is not a pixel; decoding does not reveal the verifier's verdict.
  function decode(bits) {
    const frame = readBits(bits, frameLength, 'bits');
    if (!frame.ok) return frame;
    return freeze({
      ok: true,
      imageBits: freeze(frame.bits.slice(0, imageLength)),
      bits: frame.bits,
      parityBit: frame.bits[imageLength]
    });
  }

  // A flip exercise selects distinct places on a single input frame, never rewrites it.
  function flip(bits, indices) {
    const frame = readBits(bits, frameLength, 'bits');
    if (!frame.ok) return frame;
    if (!Array.isArray(indices)) return error('invalid-indices', 'indices', '请用数组给出要翻转的位。');
    if (indices.length > frameLength) return error('too-many-indices', 'indices', '一帧只有 ' + frameLength + ' 个可翻转的位置。');
    const seen = new Set();
    for (let i = 0; i < indices.length; i += 1) {
      if (!has(indices, i)) return error('invalid-index', 'indices', '翻转位置不能缺项。');
      const index = indices[i];
      if (!Number.isInteger(index) || index < 0 || index >= frameLength) {
        return error('invalid-index', 'indices', '位置索引须为 0 到 ' + (frameLength - 1) + ' 间的整数。');
      }
      if (seen.has(index)) return error('duplicate-index', 'indices', '一次操作不能重复选择同一位。');
      seen.add(index);
    }
    return freeze({ ok: true, bits: freeze(frame.bits.map((bit, index) => seen.has(index) ? 1 - bit : bit)) });
  }

  // Verification needs only the receiver's ten bits and the frozen transmission mode.
  // A pass is not evidence of bitwise equality (any even number of distinct flips passes).
  function verify(bits, mode = 'even') {
    if (!validMode(mode)) return modeError();
    const frame = readBits(bits, frameLength, 'bits');
    if (!frame.ok) return frame;
    const ones = countOnes(frame.bits);
    const observedParity = ones % 2 ? 'odd' : 'even';
    return freeze({ ok: true, pass: observedParity === mode, ones, mode, observedParity });
  }

  // Two-frame truth for a classroom observer; it is NOT what the receiver can infer.
  function compare(sentBits, receivedBits) {
    const sent = readBits(sentBits, frameLength, 'sentBits');
    if (!sent.ok) return sent;
    const received = readBits(receivedBits, frameLength, 'receivedBits');
    if (!received.ok) return received;
    const flipped = [];
    for (let index = 0; index < frameLength; index += 1) {
      if (sent.bits[index] !== received.bits[index]) flipped.push(index);
    }
    const parityFlipped = sent.bits[imageLength] !== received.bits[imageLength];
    return freeze({
      ok: true,
      flipped: freeze(flipped),
      totalFlips: flipped.length,
      imageFlips: flipped.length - Number(parityFlipped),
      parityFlipped
    });
  }

  return freeze({ imageLength, frameLength, encode, decode, flip, verify, compare });
});
