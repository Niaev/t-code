<h1 align="center">T Code</h1>

<p align="center">
<img src="imgs/other/t-code-100x100.png" style="width: 100px;">
</p>

<p align="center">
A text to image cryptography
</p>

## Table of contents

* [What is it?](#what-is-it)

* [How does "T Code" work?](#how-does-t-code-work)
  * [Alphabet](#alphabet)
  * [Forming sentences](#forming-sentences)

* [How to use "T Code" Python script encoder?](#how-to-use-t-code-python-script-encoder)
  * [Requirements](#requirements)
  * [Using CLI encoder](#using-cli-encoder)
  * [Using it on code](#using-it-on-code)

* [Decoding a PNG](#decoding-a-png)

* [Web workshop](#web-workshop)

## What is it?

As the text on the top of this README says, it is a text to image cryptography. Actually, T Code concept is about transforming normal text to encoded text with a bunch of symbols that are pretty much different from any language's alphabet. About, this repository, it gets plain text and encodes it to PNG.

You can use the same concept presented here to encode it by hand -- and it is much cooler, but making an algorithm for it was fun.

## How does "T Code" work

### Alphabet

T Code has an own alphabet of 28 symbols that supports the whole latin alphabet (26 symbols), space (` `, 1 symbol) and period (`.`, 1 symbol). 

For coding reasons, all the latin alphabet symbols are considered as lower case, it can be upper case if you want if you are trying to encode or decode by hands, but I had to decide it to code this. This means T Code is case insensitive.

You can check the 28 symbols by looking at the folder `imgs/alphabet`, or looking at the table below.

<p align="center">

| | | | |
| --- | --- | --- | --- |
| ![](imgs/alphabet/space.png) - ` ` (space) | ![](imgs/alphabet/g.png) - `g` | ![](imgs/alphabet/n.png) - `n` | ![](imgs/alphabet/u.png) - `u` |
| ![](imgs/alphabet/a.png) - `a` | ![](imgs/alphabet/h.png) - `h` | ![](imgs/alphabet/o.png) - `o` | ![](imgs/alphabet/v.png) - `v` |
| ![](imgs/alphabet/b.png) - `b` | ![](imgs/alphabet/i.png) - `i` | ![](imgs/alphabet/p.png) - `p` | ![](imgs/alphabet/w.png) - `w` |
| ![](imgs/alphabet/c.png) - `c` | ![](imgs/alphabet/j.png) - `j` | ![](imgs/alphabet/q.png) - `q` | ![](imgs/alphabet/x.png) - `x` |
| ![](imgs/alphabet/d.png) - `d` | ![](imgs/alphabet/k.png) - `k` | ![](imgs/alphabet/r.png) - `r` | ![](imgs/alphabet/y.png) - `y` |
| ![](imgs/alphabet/e.png) - `e` | ![](imgs/alphabet/l.png) - `l` | ![](imgs/alphabet/s.png) - `s` | ![](imgs/alphabet/z.png) - `z` |
| ![](imgs/alphabet/f.png) - `f` | ![](imgs/alphabet/m.png) - `m` | ![](imgs/alphabet/t.png) - `t` | ![](imgs/alphabet/period.png) - `.` |

</p>

So any other ASCII character or letter ot alphabet are simply not supported. For the code, it just changes numbers digits to its forms in word (in english), replaces `?` and `!` for `.` and erase everything else to avoid exceptions. 

So using the text: 

<p align="center">
<code>Hey, bro!!1! That's a REALLY nice cryptography you got there!!! :D</code>
</p>

It will be transformed to:

<p align="center">
<code>hey bro..one . thats a really nice cryptography you got there... d</code>
</p>

To be properly encoded. So avoid trying this kind of text. Or not, it's up to you.

All images are 16x16 pixels because it's easier.

### Forming sentences

As you can see, all symbols have a line that can be at the top, bottom, right or left of the symbol image. This line indicates the direction of the next symbol in a sentence. So if you get `abc` for example, the three letters will be disposed side by side, from the left to the right, since the lines in those symbols are facing the right direction.

<p align="center">
<img src="imgs/alphabet/a.png"> <img src="imgs/alphabet/b.png"> <img src="imgs/alphabet/b.png">
</p>

But it is not just that. We mark the start of the sentence with an outside border. So using again the example of `abc` we got:

<p align="center">
<img src="imgs/examples/abc.png">
</p>

Another example with `t code is fun`:

<p align="center">
<img src="imgs/examples/fun.png">
</p>

And a last one with the sentence from the previous section (`hey bro..one . thats a really nice cryptography you got there... d`):

<p align="center">
<img src="imgs/examples/not-fun.png">
</p>

## How to use "T Code" Python script encoder

### Requirements

First of all you need Python 3 installed. It's not a big deal. Also, you need [Pillow](https://pypi.org/project/Pillow/), which is also not a big of a deal.

But if you want to create a Python [virtualenv](https://virtualenv.pypa.io/en/latest/) similar to mine, you can do it by using `reqs.txt` to install the packages I have.

```
pip install -r reqs.txt
```

### Using CLI encoder

After having all set, you can enter the folder of the repository with your terminal and run like this:

```text
python3 index.py TEXT [save [OUTPUT]]
```

* `TEXT` is the text to encode. Quote it if it contains spaces.
* `save` saves the image as a PNG. If omitted or replaced with another value, the script opens the image for viewing.
* `OUTPUT` is an optional path used in save mode. The script appends `.png`. If the path is omitted or followed by extra arguments, the script uses a timestamp for the filename.

```sh
python3 index.py --help
python3 index.py "t code is fun"
python3 index.py "t code is fun" save
python3 index.py "t code is fun" save example
```

Use `-- -h`, `-- --help`, `-- --decode`, or `-- web` to encode them as literal text.

### Using it on code

The whole algorithm is based on three main functions: `clear_text`, `get_text_array`, `matrix_to_image`.

* `clear_text` - It will basically transform the text as said in [alphabet section](#alphabet).
* `get_text_array` - With the text already correctly processed, it will create an array that corresponds to the final image, but with `0` on empty spaces, the actual chars on the correct spots and the initial char plus a `*` that indicates the first symbol/letter.
* `matrix_to_image` - With the generated matrix, it just creates the image and returns it as an object.

So your code will look like the below:

```python
from utils.handle_text import clear_text
from utils.handle_matrix import get_text_array
from utils.handle_images import matrix_to_image

text = 't code is fun'
t = clear_text(text)
l = get_text_array(t)
img = matrix_to_image(l)

img.save('Example.png')
```

## Decoding a PNG

Pass an original-size T Code PNG to the decoder:

```sh
python3 index.py --decode imgs/examples/fun.png
```

This prints `t code is fun`. The decoder reads the 16×16 tiles, starts at the
boxed symbol, and follows each symbol's direction, skipping tiles it has already
read. Use PNGs saved by the encoder or the examples in this repository. The tiles
need their original size and colors.

The decoded text reflects the [alphabet's normalization rules](#alphabet).
For example, encoding and decoding `Hi!` gives `hi.`.

## Web workshop

Write a message, download it as PNG or SVG, or open an original-size T Code PNG
and follow its symbols one step at a time. The workshop runs the same Python
encoder and decoder as the CLI in a browser worker. Messages and images stay in
the browser.

From a source checkout, prepare the runtime once while online and then launch:

```sh
python3 index.py web --setup
python3 index.py web
```

See the [workshop guide](web/README.md) to run it locally or deploy it.
