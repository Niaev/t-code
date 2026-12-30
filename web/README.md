# T Code workshop

**Write** updates the sheet as you type. It accepts up to 512 symbols after
normalization. **Save PNG** uses the same tiles as the CLI. **Save SVG** draws
the original tiles as vector paths.

**Read** opens an original-size T Code PNG or the example sheet. Select
**Read this sheet** in the writer to follow your current message directly.
Use **Previous**, **Next**, and **Reset** to follow the path from the boxed
starting symbol. The grid marks the cells you've read and points to the next
unread cell. **Save SVG** in the reader includes the grid, highlights, and arrow.

**Alphabet** lets you search the 28 glyphs and inspect them. On narrow screens,
scroll the chart sideways to see all four directions while the dot-pattern
labels stay pinned on the left. Select **Try changing it** to rotate the side line
or step through the seven dot patterns. **Docs** shows the repository README and
links directly to the alphabet explorer.

VHS effects start off and remember your choice. Select the T Code hologram to
inspect the emblem and drag to change the viewing angle.

## Run locally

From the repository root, run setup once while online. It downloads and verifies
the pinned Pyodide runtime and its Pillow wheel.

```sh
python3 index.py web --setup
python3 index.py web
```

The launcher builds from the current checkout and serves the workshop locally
using the cached runtime. Keep the terminal open while using the app. Run
`python3 index.py web --no-browser` to print the address, or pass `--port 8000` to
use a specific port.

On the hosted site, **Download** offers a ZIP of the built workshop. Extract it
and run `python3 -m http.server 8000 --bind 127.0.0.1` from the extracted directory
to run it offline.

## Deploy

The repository's [Vercel configuration](../vercel.json) builds and publishes
`site-output` with `python3 -m scripts.build_web site-output`. To build manually,
use a new or empty output directory. To use local copies of the pinned archives,
supply `--runtime-archive` and `--pillow-wheel`. Set the Vercel project's
production branch to `master` and attach `tcode.tiag0nes.com` when releasing.

## Embed the writer

The compact page at `/embed/` uses the workshop's writer. Once the site is
deployed, use this iframe in the portfolio:

```html
<iframe title="T Code writer" src="https://tcode.tiag0nes.com/embed/"
        width="640" height="430" loading="lazy"
        style="display:block;max-width:100%;border:0"></iframe>
```
