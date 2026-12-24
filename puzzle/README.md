# Cat puzzle finder

A web page that numbers loose jigsaw pieces and recognises them again from a photo or live through the camera. Pick up a piece in the live view and the ones that may join it light up. Add a photo of the box lid to arrange the pieces.

Pictures are processed in your browser and are not uploaded. Numbers are saved in the browser you use.

- `index.html`: the page
- `core.js`: finding, recognising, arranging and edge matching
- `worker.js`: runs `core.js` in the background
- `pieces.png`, `pieces.json`, `cat.png`, `start.jpg`: the starting set of pieces

To run it locally: `python3 -m http.server`, then open http://localhost:8000. The camera needs HTTPS or localhost.
