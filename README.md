# Floorballians

https://kuronity.github.io/Floorballians/index.html

An app for building, playing and sharing floorball exercises in 3D.

It is a plain website with no build step. GitHub Pages serves the files as they are.

- `index.html`, `home.js`: the landing page with a week calendar and the exercises for Tuesday and Thursday
- `exercises.html`, `app.js`: playing, editing and saving exercises
- `matches.js`: the matches of the week, entered by editors
- `matches.json`: the season's matches, which an editor can add with one press
- `week.js`: week numbers and dates
- `library.js`: loading saved exercises, used by both pages
- `team.js`: the shared database and signing in, used by both pages
- `firebase-config.js`: which Firebase project to use
- `firestore.rules`: who may read and change what in that project
- `style.css`: the look of both pages
- `solver.js`: turns an exercise (rows, steps, cones) into a timeline
- `scene.js`: the 3D rink and players, drawn with Three.js
- `exercises.json`: the first exercises

Exercises and training days are stored in a Firebase project. Everyone can watch them, and only signed-in editors can change them.
To make someone an editor, add a document in the `editors` collection in the Firebase console, with their Google email in lower case as its ID.
For a shared test account, add a user with a password under Authentication (`<username>@floorballians.firebaseapp.com`), and use its User UID as the ID. People then sign in with the username. Delete the document to take away the access.
`exercises.json` was used to fill the database the first time.

To try it locally, run `python3 -m http.server` in this folder and open http://localhost:8000.
