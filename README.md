# msgpack-lite

[![Node.js CI](https://github.com/kawanet/msgpack-lite/workflows/Node.js%20CI/badge.svg?branch=main)](https://github.com/kawanet/msgpack-lite/actions/)
[![npm version](https://img.shields.io/npm/v/msgpack-lite)](https://www.npmjs.com/package/msgpack-lite)
[![gzip size](https://img.badgesize.io/https://cdn.jsdelivr.net/npm/msgpack-lite/dist/msgpack.min.js?compression=gzip)](https://cdn.jsdelivr.net/npm/msgpack-lite/dist/msgpack.min.js)

Fast Pure JavaScript MessagePack Encoder and Decoder

Online demo: [http://kawanet.github.io/msgpack-lite/](http://kawanet.github.io/msgpack-lite/)

### Encoding and Decoding MessagePack

```js
const msgpack = require("msgpack-lite");

// encode from JS Object to MessagePack (Buffer)
const buffer = msgpack.encode({"foo": "bar"});

// decode from MessagePack (Buffer) to JS Object
const data = msgpack.decode(buffer); // => {"foo": "bar"}

// if encode/decode receives an invalid argument an error is thrown
```

### Writing to MessagePack Stream

```js
const fs = require("fs");
const msgpack = require("msgpack-lite");

const writeStream = fs.createWriteStream("test.msp");
const encodeStream = msgpack.createEncodeStream();
encodeStream.pipe(writeStream);

// send multiple objects to stream
encodeStream.write({foo: "bar"});
encodeStream.write({baz: "qux"});

// call this once you're done writing to the stream.
encodeStream.end();
```

### Reading from MessagePack Stream

#### Transport chunks and complete values

A decode stream emits complete top-level MessagePack values. One input chunk
can contain several values, and a value can span several chunks. Chunk
boundaries do not mark MessagePack value boundaries:

```js
const decoder = msgpack.createDecodeStream();
decoder.on("data", value => console.log(value));

const encoded = msgpack.encode({items: [1, 2]});
decoder.write(encoded.subarray(0, encoded.length - 1)); // no value emitted yet
decoder.end(encoded.subarray(encoded.length - 1)); // emits {items: [1, 2]}
```

The decoder attempts to read values when chunks arrive. If the next value is
incomplete, it retains those bytes and retries that value from its start when
more input arrives. It does not retain a partially decoded object's properties
or emit individual elements of an incomplete array.

Consequently, timing from the final byte of one large object to its `data`
event still includes decoding that whole object. Splitting the transport into
smaller chunks does not make that object's parsing incremental and can cause
repeated work. If your protocol permits it, send a sequence of smaller
top-level MessagePack values to make complete records available earlier.

Note that a top-level `null` value ends the decode stream early, because
Node.js streams treat `null` as EOF.

For a file containing successive MessagePack values:

```js
const fs = require("fs");
const msgpack = require("msgpack-lite");

const readStream = fs.createReadStream("test.msp");
const decodeStream = msgpack.createDecodeStream();

// show multiple objects decoded from stream
readStream.pipe(decodeStream).on("data", console.warn);
```

#### Streaming top-level null values

Node streams reserve a bare `null` chunk for end-of-stream, so the default
object-stream interface cannot carry top-level MessagePack nil values. Use
`wrap: true` when your data may contain them:

```js
const encodeStream = msgpack.createEncodeStream({wrap: true});
const decodeStream = msgpack.createDecodeStream({wrap: true});
encodeStream.pipe(decodeStream);
decodeStream.on("data", record => console.log(record.value));

encodeStream.write({value: null});
encodeStream.end({value: false}); // logs null, then false
```

The wrapped decoder emits `{value: decodedValue}` for every value, including
nil (`0xc0`). The wrapped encoder requires an object with its own `value`
property and encodes only that property. The envelope is not part of the
MessagePack bytes, so a wrapped decoder also accepts ordinary MessagePack
input from other encoders. Both options default to `false`.

Nested nulls, such as `{item: null}` or `[null]`, already work without wrapping.
Wrapping is needed to distinguish a top-level null value from the Node stream's
end marker; it does not change the behavior of `msgpack.encode` or
`msgpack.decode`.

### Decoding MessagePack Bytes Array

```js
const msgpack = require("msgpack-lite");

// decode() accepts Buffer instance per default
msgpack.decode(Buffer.from([0x81, 0xA3, 0x66, 0x6F, 0x6F, 0xA3, 0x62, 0x61, 0x72]));

// decode() also accepts Array instance
msgpack.decode([0x81, 0xA3, 0x66, 0x6F, 0x6F, 0xA3, 0x62, 0x61, 0x72]);

// decode() accepts raw Uint8Array instance as well
msgpack.decode(new Uint8Array([0x81, 0xA3, 0x66, 0x6F, 0x6F, 0xA3, 0x62, 0x61, 0x72]));
```

### Command Line Interface

A CLI tool bin/msgpack converts data stream from JSON to MessagePack and vice versa.

```sh
$ echo '{"foo": "bar"}' | ./bin/msgpack -Jm | od -tx1
0000000    81  a3  66  6f  6f  a3  62  61  72

$ echo '{"foo": "bar"}' | ./bin/msgpack -Jm | ./bin/msgpack -Mj
{"foo":"bar"}
```

Use `-` for a standard input or output filename, for example `./bin/msgpack -Jm - output.msp`
to read JSON from standard input and write MessagePack to a file.

### Installation

```sh
$ npm install --save msgpack-lite
```

### Tests

Run tests on node.js:

```sh
$ make test
```

### Browser Build

Browser version [msgpack.min.js](https://cdn.jsdelivr.net/npm/msgpack-lite/dist/msgpack.min.js) is also available. 50KB minified, 14KB gziped.

```html
<!--[if lte IE 9]>
<script src="https://cdnjs.cloudflare.com/ajax/libs/es5-shim/4.1.10/es5-shim.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/json3/3.3.2/json3.min.js"></script>
<![endif]-->
<script src="https://cdn.jsdelivr.net/npm/msgpack-lite/dist/msgpack.min.js"></script>
<script>
// encode from JS Object to MessagePack (Uint8Array)
var buffer = msgpack.encode({foo: "bar"});

// decode from MessagePack (Uint8Array) to JS Object
var array = new Uint8Array([0x81, 0xA3, 0x66, 0x6F, 0x6F, 0xA3, 0x62, 0x61, 0x72]);
var data = msgpack.decode(array);
</script>
```

### MessagePack Mapping Table

The following table shows how JavaScript objects (value) will be mapped to 
[MessagePack formats](https://github.com/msgpack/msgpack/blob/master/spec.md)
and vice versa.

Source Value|MessagePack Format|Value Decoded
----|----|----
null, undefined|nil format family|null
Boolean (true, false)|bool format family|Boolean (true, false)
Number (32bit int)|int format family|Number (int or double)
Number (64bit double)|float format family|Number (double)
String|str format family|String
Buffer|bin format family|Buffer
Array|array format family|Array
Map|map format family|Map (if `usemap=true`)
Object (plain object)|map format family|Object (or Map if `usemap=true`)
Object (see below)|ext format family|Object (see below)

Note that both `null` and `undefined` are mapped to nil `0xC0` type.
This means `undefined` value will be *upgraded* to `null` in other words.

### Extension Types

The MessagePack specification allows 128 application-specific extension types. 
The library uses the following types to make round-trip conversion possible
for JavaScript native objects.

Type|Object|Type|Object
----|----|----|----
0x00||0x10|
0x01|EvalError|0x11|Int8Array
0x02|RangeError|0x12|Uint8Array
0x03|ReferenceError|0x13|Int16Array
0x04|SyntaxError|0x14|Uint16Array
0x05|TypeError|0x15|Int32Array
0x06|URIError|0x16|Uint32Array
0x07||0x17|Float32Array
0x08||0x18|Float64Array
0x09||0x19|Uint8ClampedArray
0x0A|RegExp|0x1A|ArrayBuffer
0x0B|Boolean|0x1B|Buffer
0x0C|String|0x1C|
0x0D|Date|0x1D|DataView
0x0E|Error|0x1E|
0x0F|Number|0x1F|

Other extension types are mapped to built-in ExtBuffer object.

### Custom Extension Types (Codecs)

Register a custom extension type number to serialize/deserialize your own class instances.

```js
const msgpack = require("msgpack-lite");

const codec = msgpack.createCodec();
codec.addExtPacker(0x3F, MyVector, myVectorPacker);
codec.addExtUnpacker(0x3F, myVectorUnpacker);

const data = new MyVector(1, 2);
const encoded = msgpack.encode(data, {codec: codec});
const decoded = msgpack.decode(encoded, {codec: codec});

function MyVector(x, y) {
  this.x = x;
  this.y = y;
}

function myVectorPacker(vector) {
  const array = [vector.x, vector.y];
  return msgpack.encode(array); // return Buffer serialized
}

function myVectorUnpacker(buffer) {
  const array = msgpack.decode(buffer);
  return new MyVector(array[0], array[1]); // return Object deserialized
}
```

The first argument of `addExtPacker` and `addExtUnpacker` should be an integer within the range of 0 and 127 (0x0 and 0x7F). `myVectorPacker` is a function that accepts an instance of `MyVector`, and should return a buffer representing that instance. `myVectorUnpacker` is the opposite: it accepts a buffer and should return an instance of `MyVector`.

If you pass an array of functions to `addExtPacker` or `addExtUnpacker`, the value to be encoded/decoded will pass through each one in order. This allows you to do things like this:

```js
codec.addExtPacker(0x00, Date, [Number, msgpack.encode]);
```

You can also pass the `codec` option to `msgpack.Decoder(options)`, `msgpack.Encoder(options)`, `msgpack.createEncodeStream(options)`, and `msgpack.createDecodeStream(options)`.

If you wish to modify the default built-in codec, you can access it at `msgpack.codec.preset`.

#### Preserving JavaScript Sets

`Set` has no built-in extension handler. Register one with an unused
application-specific type number, encode its members as an array, and rebuild
the Set when decoding:

```js
const msgpack = require("msgpack-lite");
const SET_TYPE = 0x20; // choose a number not used by your other extensions
const codec = msgpack.createCodec({preset: true});
const options = {codec};

codec.addExtPacker(SET_TYPE, Set, value =>
  msgpack.encode(Array.from(value), options));
codec.addExtUnpacker(SET_TYPE, bytes =>
  new Set(msgpack.decode(bytes, options)));

const input = new Set(["hello", 42, new Set(["nested"])]);
const encoded = msgpack.encode(input, options);
const decoded = msgpack.decode(encoded, options);
// decoded and its nested Set are Set instances.
```

Pass the same codec to the outer calls and the extension callbacks so nested
Sets use the same handlers. `preset: true` also retains built-in handlers for
members such as Dates and typed arrays. An empty Set becomes an empty array
inside the extension payload and decodes back to an empty Set.

Both endpoints must agree on the type number and payload format; this is an
application convention, not a standard MessagePack Set type. Members follow
their normal MessagePack conversions, and this recipe does not support cyclic
Sets or preserve shared object identity.

### Custom Codec Options

`msgpack.createCodec()` function accepts some options.

It does NOT have the preset extension types defined when no options given.

```js
const codec = msgpack.createCodec();
```

`preset`: It has the preset extension types described above.

```js
const codec = msgpack.createCodec({preset: true});
```

`safe`: It runs a validation of the value before writing it into buffer. This is the default behavior for some old browsers which do not support `ArrayBuffer` object.

```js
const codec = msgpack.createCodec({safe: true});
```

`useraw`: It uses `raw` formats instead of `bin` and `str`.

```js
const codec = msgpack.createCodec({useraw: true});
```

`int64`: It decodes msgpack's `int64`/`uint64` formats with [int64-buffer](https://github.com/kawanet/int64-buffer) object.

```js
const codec = msgpack.createCodec({int64: true});
```

`binarraybuffer`: It ties msgpack's `bin` format with `ArrayBuffer` object, instead of `Buffer` object.

```js
const codec = msgpack.createCodec({binarraybuffer: true, preset: true});
```

`uint8array`: It returns Uint8Array object when encoding, instead of `Buffer` object.

```js
const codec = msgpack.createCodec({uint8array: true});
```

`usemap`: Uses the global JavaScript Map type, if available, to pack Map
instances and unpack MessagePack map elements.

```js
const codec = msgpack.createCodec({usemap: true});
```

To combine Maps with built-in extension types such as `Uint8Array`, also enable
`preset`. Custom codecs do not inherit the default codec's extension handlers:
`usemap` alone does not preserve typed arrays. Pass the codec to both encoding
and decoding to preserve both types.

```js
const codec = msgpack.createCodec({usemap: true, preset: true});
const value = new Map([["bytes", new Uint8Array([1, 2, 3])]]);
const encoded = msgpack.encode(value, {codec});
const decoded = msgpack.decode(encoded, {codec});
// decoded is a Map; decoded.get("bytes") is Uint8Array [1, 2, 3].
```


### Compatibility Mode

The [compatibility mode](https://github.com/kawanet/msgpack-lite/issues/22) respects for [msgpack's old spec](https://github.com/msgpack/msgpack/blob/master/spec-old.md). Set `true` to `useraw`.

```js
// default mode handles both str and bin formats individually
msgpack.encode("Aa"); // => <Buffer a2 41 61> (str format)
msgpack.encode(Buffer.from([0x41, 0x61])); // => <Buffer c4 02 41 61> (bin format)

msgpack.decode(Buffer.from([0xa2, 0x41, 0x61])); // => 'Aa' (String)
msgpack.decode(Buffer.from([0xc4, 0x02, 0x41, 0x61])); // => <Buffer 41 61> (Buffer)

// compatibility mode handles only raw format both for String and Buffer
const options = {codec: msgpack.createCodec({useraw: true})};
msgpack.encode("Aa", options); // => <Buffer a2 41 61> (raw format)
msgpack.encode(Buffer.from([0x41, 0x61]), options); // => <Buffer a2 41 61> (raw format)

msgpack.decode(Buffer.from([0xa2, 0x41, 0x61]), options); // => <Buffer 41 61> (Buffer)
msgpack.decode(Buffer.from([0xa2, 0x41, 0x61]), options).toString(); // => 'Aa' (String)
```

### Repository

- [https://github.com/kawanet/msgpack-lite](https://github.com/kawanet/msgpack-lite)

### See Also

- [http://msgpack.org/](http://msgpack.org/)

### License

The MIT License (MIT)

Copyright (c) 2015-2026 Yusuke Kawasaki

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
