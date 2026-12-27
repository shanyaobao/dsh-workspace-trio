// Single-process runner: works even when the ambient sandbox forbids the
// child-process spawning that `node --test` uses internally.
import './config.test.js'
import './layout.test.js'
import './prompt.test.js'
import './plugin.test.js'
