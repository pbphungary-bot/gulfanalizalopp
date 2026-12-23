# Drill video generator (experiment, not in the app)

`node render.js <en|hu> <out.mp4> <workdir>` draws the Gate Drill (`putt-gate-3ft`) as a 28 s top-down video using the
app's own drill text. Needs node + playwright + ffmpeg. Distances are to scale (ball 42.7 mm, hole 108 mm, gate 30 cm in
front of the ball, hole 1 m then 2 m away). The gate width (55 mm) is a drawing choice: the drill only says "just wider
than the ball". A putter head (drawn top-down, back and through) strikes the ball; stroke lengths and head size are drawing choices. Only the correct roll is shown; no results are invented. Not imported by the app.
