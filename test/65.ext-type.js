var {describe, it} = require("node:test");
var assert = require("node:assert").strict;
var msgpack = require("../index");
var TITLE = "65.ext-type.js";

describe(TITLE, function() {
  // README: the first argument of addExtPacker/addExtUnpacker should be
  // an integer within the range of 0 and 127. Out-of-range types used to
  // fail later with "uint8[value.type] is not a function" (packer) or
  // silently never match a decoded type byte (unpacker).
  var INVALID = [-1, 128, 255, 256, 1.5, NaN, "0x3F", null, undefined];

  it("addExtPacker rejects out-of-range extension types", function() {
    INVALID.forEach(function(etype) {
      var codec = msgpack.createCodec();
      assert.throws(function() {
        codec.addExtPacker(etype, Date, function(value) { return Buffer.from([1]); });
      }, RangeError, "etype: " + etype);
    });
  });

  it("addExtUnpacker rejects out-of-range extension types", function() {
    INVALID.forEach(function(etype) {
      var codec = msgpack.createCodec();
      assert.throws(function() {
        codec.addExtUnpacker(etype, function(buffer) { return buffer; });
      }, RangeError, "etype: " + etype);
    });
  });

  it("boundary types 0 and 127 still round-trip", function() {
    [0, 127].forEach(function(etype) {
      var codec = msgpack.createCodec();
      function Box(value) { this.value = value; }
      codec.addExtPacker(etype, Box, function(box) { return Buffer.from([box.value]); });
      codec.addExtUnpacker(etype, function(buffer) { return new Box(buffer[0]); });
      var decoded = msgpack.decode(msgpack.encode(new Box(42), {codec: codec}), {codec: codec});
      assert.ok(decoded instanceof Box);
      assert.equal(decoded.value, 42);
    });
  });
});
