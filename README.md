# Floorballians

https://kuronity.github.io/Floorballians/index.html

An app for building, playing and sharing floorball exercises in 3D.

It is a plain website with no build step. GitHub Pages serves the files as they are.

- `index.html`, `style.css`: the page
- `solver.js`: turns an exercise (rows, steps, cones) into a timeline
- `scene.js`: the 3D rink and players, drawn with Three.js
- `app.js`: playing, editing and saving
- `exercises.json`: the exercises every visitor starts with

What a visitor creates or edits is saved in their own browser only.
To try it locally, run `python3 -m http.server` in this folder and open http://localhost:8000.
