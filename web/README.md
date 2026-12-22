# T Code workshop

**Write** updates the sheet as you type. It accepts up to 512 symbols after
normalization. **Save PNG** uses the same tiles as the CLI. **Save SVG** draws
the original tiles as vector paths.

**Read** opens an original-size T Code PNG or the example sheet. Select
**Read this sheet** in the writer to follow your current message directly.
Use **Previous**, **Next**, and **Reset** to follow the path from the boxed
starting symbol. The grid marks the cells you've read and points to the next
unread cell. **Save SVG** in the reader includes the grid, highlights, and arrow.

**Alphabet** lets you search the 28 glyphs and inspect them. Select **Try changing
it** to rotate the side line or step through the seven dot patterns. **Docs**
shows the repository README and links directly to the alphabet explorer.

VHS effects start off and remember your choice. Select the T Code hologram to
inspect the emblem and drag to change the viewing angle.

## Run locally

Build from the repository root with Python 3, using a new or empty output
directory. The build fetches the pinned Pyodide runtime and its Pillow wheel.

```sh
python3 -m scripts.build_web site-output
python3 -m http.server 8000 --bind 127.0.0.1 --directory site-output
```

Open `http://127.0.0.1:8000/`. The site serves its own runtime and Python files.
To build using local copies of the same archives, supply `--runtime-archive`
and `--pillow-wheel`.

On the hosted site, **Download** offers a ZIP of the built workshop. Extract it
and run `python3 -m http.server 8000 --bind 127.0.0.1` from the extracted directory
to run it offline.

## Deploy

The repository's [Vercel configuration](../vercel.json) builds and publishes
`site-output` using the same command. Set the Vercel project's production
branch to `master` and attach `tcode.tiag0nes.com` when releasing the workshop.
