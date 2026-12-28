# Report of 200 runs

## Claims

| # | Claim | Holds | Every seed |
|---|---|---|---|
| 1 | A health check only stops a release that cannot start | yes | seed 1: never starts 0, always fails 17636; seed 2: never starts 0, always fails 18019; seed 3: never starts 0, always fails 17638; seed 4: never starts 0, always fails 17662; seed 5: never starts 0, always fails 17758 |
| 2 | A test before the switch misses what shows up later | yes | seed 1: blue-green 13274, canaries 50 and 74; seed 2: blue-green 13428, canaries 99 and 90; seed 3: blue-green 13144, canaries 99 and 83; seed 4: blue-green 13225, canaries 38 and 109; seed 5: blue-green 13319, canaries 36 and 95 |
| 3 | A canary keeps the damage small | yes | seed 1: at most 99, 8 of 8 stopped; seed 2: at most 99, 8 of 8 stopped; seed 3: at most 99, 8 of 8 stopped; seed 4: at most 109, 8 of 8 stopped; seed 5: at most 112, 8 of 8 stopped |
| 4 | Error rates cannot see a wrong price | yes | seed 1: limits finished (9235), compares stopped (83); seed 2: limits finished (9477), compares stopped (91); seed 3: limits finished (9239), compares stopped (72); seed 4: limits finished (9147), compares stopped (57); seed 5: limits finished (9410), compares stopped (79) |
| 5 | Fixed limits blame the new version for somebody else's outage | yes | seed 1: limits stopped, compares finished; seed 2: limits stopped, compares finished; seed 3: limits stopped, compares finished; seed 4: limits stopped, compares finished; seed 5: limits stopped, compares finished |
| 6 | Being careful costs time, not releases | yes | seed 1: finished after 4, 5, 9, 96, 94 s; seed 2: finished after 4, 5, 9, 94, 96 s; seed 3: finished after 3, 4, 9, 95, 95 s; seed 4: finished after 4, 5, 9, 96, 96 s; seed 5: finished after 4, 5, 9, 96, 95 s |

## Hurt checkouts in the first 3 minutes

Mean, with the lowest and highest seed. On the bad day the bank fails 20% of requests for everyone.

| Release | rolling | rolling-with-check | blue-green | canary-with-limits | canary-that-compares |
|---|---|---|---|---|---|
| good | 17 (3 to 35)<br>finished 5, stopped 0 of 5 | 0 (0 to 0)<br>finished 5, stopped 0 of 5 | 0 (0 to 0)<br>finished 5, stopped 0 of 5 | 0 (0 to 0)<br>finished 5, stopped 0 of 5 | 0 (0 to 0)<br>finished 5, stopped 0 of 5 |
| never-starts | 17830 (17722 to 18099)<br>finished 0, stopped 0 of 5 | 0 (0 to 0)<br>finished 0, stopped 5 of 5 | 0 (0 to 0)<br>finished 0, stopped 5 of 5 | 0 (0 to 0)<br>finished 0, stopped 5 of 5 | 0 (0 to 0)<br>finished 0, stopped 5 of 5 |
| always-fails | 17832 (17690 to 18109)<br>finished 5, stopped 0 of 5 | 17743 (17636 to 18019)<br>finished 5, stopped 0 of 5 | 0 (0 to 0)<br>finished 0, stopped 5 of 5 | 96 (83 to 112)<br>finished 0, stopped 5 of 5 | 90 (84 to 97)<br>finished 0, stopped 5 of 5 |
| sometimes-fails | 889 (854 to 923)<br>finished 5, stopped 0 of 5 | 885 (855 to 907)<br>finished 5, stopped 0 of 5 | 506 (0 to 885)<br>finished 3, stopped 2 of 5 | 5 (3 to 9)<br>finished 0, stopped 5 of 5 | 24 (14 to 35)<br>finished 0, stopped 5 of 5 |
| slow | 17824 (17699 to 18071)<br>finished 5, stopped 0 of 5 | 17745 (17639 to 17986)<br>finished 5, stopped 0 of 5 | 0 (0 to 0)<br>finished 0, stopped 5 of 5 | 93 (84 to 101)<br>finished 0, stopped 5 of 5 | 90 (82 to 99)<br>finished 0, stopped 5 of 5 |
| breaks-later | 13311 (13219 to 13449)<br>finished 5, stopped 0 of 5 | 13279 (13202 to 13401)<br>finished 5, stopped 0 of 5 | 13278 (13144 to 13428)<br>finished 5, stopped 0 of 5 | 64 (36 to 99)<br>finished 0, stopped 5 of 5 | 90 (74 to 109)<br>finished 0, stopped 5 of 5 |
| wrong-price | 14238 (14107 to 14496)<br>finished 5, stopped 0 of 5 | 14179 (14056 to 14443)<br>finished 5, stopped 0 of 5 | 0 (0 to 0)<br>finished 0, stopped 5 of 5 | 9302 (9147 to 9477)<br>finished 5, stopped 0 of 5 | 76 (57 to 91)<br>finished 0, stopped 5 of 5 |
| good-on-a-bad-day | 3636 (3582 to 3666)<br>finished 5, stopped 0 of 5 | 3608 (3512 to 3738)<br>finished 5, stopped 0 of 5 | 3586 (3453 to 3698)<br>finished 0, stopped 5 of 5 | 3580 (3473 to 3716)<br>finished 0, stopped 5 of 5 | 3605 (3570 to 3628)<br>finished 5, stopped 0 of 5 |

## Seconds until everyone has a good release

| Release | rolling | rolling-with-check | blue-green | canary-with-limits | canary-that-compares |
|---|---|---|---|---|---|
| good | 4 (3 to 4) | 5 (4 to 5) | 9 (9 to 9) | 95 (94 to 96) | 95 (94 to 96) |

