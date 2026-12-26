# Floorballians

https://kuronity.github.io/Floorballians/index.html

An app for building, playing and sharing floorball exercises in 3D.

It is a plain website with no build step. GitHub Pages serves the files as they are.

- `index.html`, `home.js`: the landing page with the exercises for Tuesday and Thursday
- `exercises.html`, `app.js`: playing, editing and saving exercises
- `library.js`: loading saved exercises, used by both pages
- `style.css`: the look of both pages
- `solver.js`: turns an exercise (rows, steps, cones) into a timeline
- `scene.js`: the 3D rink and players, drawn with Three.js
- `exercises.json`: the exercises every visitor starts with

What a visitor creates or edits, the training days included, is saved in their own browser only.
To try it locally, run `python3 -m http.server` in this folder and open http://localhost:8000.
