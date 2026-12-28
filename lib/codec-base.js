// codec-base.js

var IS_ARRAY = Array.isArray;

exports.createCodec = createCodec;
exports.install = install;
exports.filter = filter;
exports.checkExtType = checkExtType;

var Bufferish = require("./bufferish");

function Codec(options) {
  if (!(this instanceof Codec)) return new Codec(options);
  this.options = options;
  this.init();
}

Codec.prototype.init = function() {
  var options = this.options;

  if (options && options.uint8array) {
    this.bufferish = Bufferish.Uint8Array;
  }

  return this;
};

function install(props) {
  for (var key in props) {
    Codec.prototype[key] = add(Codec.prototype[key], props[key]);
  }
}

function add(a, b) {
  return (a && b) ? ab : (a || b);

  function ab() {
    a.apply(this, arguments);
    return b.apply(this, arguments);
  }
}

function join(filters) {
  filters = filters.slice();

  return function(value) {
    return filters.reduce(iterator, value);
  };

  function iterator(value, filter) {
    return filter(value);
  }
}

// Application-specific extension types are 0-127; negative values are
// reserved by the MessagePack specification (e.g. -1 for timestamp).
function checkExtType(etype) {
  if (!(etype >= 0 && etype <= 127 && Math.floor(etype) === etype)) {
    throw new RangeError("extension type must be an integer between 0 and 127: " + etype);
  }
}

function filter(filter) {
  return IS_ARRAY(filter) ? join(filter) : filter;
}

// @public
// msgpack.createCodec()

function createCodec(options) {
  return new Codec(options);
}

// default shared codec

exports.preset = createCodec({preset: true});
