/* Semente Tardia - map check, a development tool.
 *
 * S.Maps.validate() loads all six maps and reports anything that would break
 * play or look wrong:
 *   - tile or prop names with no artwork (they would show as magenta squares)
 *   - exits to a missing map or spawn, exits with no way back, and walk gaps
 *     with solid tiles on them
 *   - spawns, anchors and points outside the map or on solid tiles, and rooms
 *     outside the map
 *   - spawns, anchors, points and exits that cannot be reached from the first spawn
 *   - points with an unknown action, or an action with no prompt
 *   - text keys that strings.js does not define
 *   - the Desafio da água route: the goal is reachable, and the shortcut lies on
 *     the shortest route
 *
 * It returns the problems as an array of strings. An empty array means the maps
 * are fine. From the browser console: window.Semente.Maps.validate()
 *
 * Load order: after world_maps_fields.js. Needs S.World.propImage (see the
 * change to world.js below the file).
 */
window.Semente = window.Semente || {};

(function (S) {
  "use strict";

  S.Maps = S.Maps || {};

  var W = S.World;
  var TILE = S.Config.TILE;
  var MISSING = S.Sprites.kit.missing();    // the magenta fallback image

  // Actions that story.js answers. Keep this list in step with story.js.
  var ACTIONS = [
    "talkCida", "sleep", "diary", "feed", "harvest", "water",
    "fence", "wood", "milk", "care", "race", "rest"
  ];

  var DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  // The water tile is chosen between two frames at draw time, so check one.
  function artKey(name) {
    return name === "water" ? "water0" : name;
  }

  // Tile under a pixel position. Stand spots sit inside their tile, so this is exact for them.
  function tileOf(p) {
    return { tx: Math.floor(p.x / TILE), ty: Math.floor(p.y / TILE) };
  }

  function inBounds(m, tx, ty) {
    return tx >= 0 && ty >= 0 && tx < m.w && ty < m.h;
  }

  // Breadth-first search over walkable tiles, moving in four directions.
  // Returns the number of steps to each tile, or -1 where it cannot be reached.
  // avoid(tx, ty), when given, marks extra tiles as off limits.
  function distances(m, sx, sy, avoid) {
    var n = m.w * m.h;
    var dist = new Int32Array(n);
    var queue = new Int32Array(n);
    var head = 0, tail = 0, i;

    for (i = 0; i < n; i++) dist[i] = -1;
    if (!inBounds(m, sx, sy) || m.solid[sy * m.w + sx]) return dist;

    i = sy * m.w + sx;
    dist[i] = 0;
    queue[tail++] = i;
    while (head < tail) {
      var cur = queue[head++];
      var cx = cur % m.w;
      var cy = (cur - cx) / m.w;
      for (var k = 0; k < DIRS.length; k++) {
        var nx = cx + DIRS[k][0];
        var ny = cy + DIRS[k][1];
        if (!inBounds(m, nx, ny)) continue;
        var ni = ny * m.w + nx;
        if (dist[ni] !== -1 || m.solid[ni]) continue;
        if (avoid && avoid(nx, ny)) continue;
        dist[ni] = dist[cur] + 1;
        queue[tail++] = ni;
      }
    }
    return dist;
  }

  // Ground, overlay and prop names all need artwork.
  function checkArt(id, m, problems) {
    var names = {};
    var i;
    for (i = 0; i < m.names.length; i++) {
      names[m.names[i]] = true;
      if (m.overlay[i]) names[m.overlay[i]] = true;
    }
    Object.keys(names).forEach(function (name) {
      if (S.Sprites.tile(artKey(name)) === MISSING) {
        problems.push(id + ": no artwork for tile '" + name + "'");
      }
    });

    var seen = {};
    m.props.forEach(function (p) {
      if (seen[p.name]) return;
      seen[p.name] = true;
      if (W.propImage(p.name) === MISSING) {
        problems.push(id + ": no artwork for prop '" + p.name + "'");
      }
    });
  }

  // Spawns, anchors and points stand on walkable ground inside the map.
  // Rooms must lie inside the map too.
  function checkSpots(id, m, problems) {
    function spot(kind, name, p) {
      var t = tileOf(p);
      if (!inBounds(m, t.tx, t.ty)) {
        problems.push(id + ": " + kind + " '" + name + "' is outside the map");
      } else if (W.blocked(m, p.x, p.y)) {
        problems.push(id + ": " + kind + " '" + name + "' stands on a solid tile");
      }
    }
    Object.keys(m.spawns).forEach(function (n) { spot("spawn", n, m.spawns[n]); });
    Object.keys(m.anchors).forEach(function (n) { spot("anchor", n, m.anchors[n]); });
    m.points.forEach(function (p) { spot("point", p.id, p); });

    m.rooms.forEach(function (r) {
      if (r.tx < 0 || r.ty < 0 || r.tx + r.tw > m.w || r.ty + r.th > m.h) {
        problems.push(id + ": room '" + r.key + "' runs outside the map");
      }
    });
  }

  // Farm beds (B.bed) must match the harvest grid, lie inside the map, and have
  // walkable plots, so Acvi can stand on them.
  function checkBeds(id, m, problems) {
    var H = S.Config.HARVEST;
    m.beds.forEach(function (b) {
      if (b.cols !== H.COLS || b.rows !== H.ROWS) {
        problems.push(id + ": bed '" + b.id + "' is " + b.cols + "x" + b.rows +
          ", but the harvest grid is " + H.COLS + "x" + H.ROWS);
      }
      if (b.tx < 0 || b.ty < 0 || b.tx + b.cols > m.w || b.ty + b.rows > m.h) {
        problems.push(id + ": bed '" + b.id + "' runs outside the map");
        return;
      }
      for (var j = b.ty; j < b.ty + b.rows; j++) {
        for (var i = b.tx; i < b.tx + b.cols; i++) {
          if (m.solid[j * m.w + i]) {
            problems.push(id + ": bed '" + b.id + "' has a solid plot at " + i + "," + j);
            return;
          }
        }
      }
    });
  }

  // Actions must be ones story.js answers, and each one needs a prompt.
  function checkPoints(id, m, problems) {
    m.points.forEach(function (p) {
      if (!p.action) return;
      if (ACTIONS.indexOf(p.action) < 0) {
        problems.push(id + ": point '" + p.id + "' has unknown action '" + p.action + "'");
      }
      if (!p.prompt) {
        problems.push(id + ": point '" + p.id + "' has an action but no prompt");
      }
    });
  }

  // Exits need a target map, an arrival spawn there, a way back, and open tiles.
  function checkExits(id, m, maps, problems) {
    m.exits.forEach(function (e) {
      var label = "exit to '" + e.to + "'";
      var target = maps[e.to];
      if (!target) {
        problems.push(id + ": " + label + " goes to an unknown map");
        return;
      }
      if (!target.spawns[e.spawn]) {
        problems.push(id + ": " + label + " arrives at missing spawn '" + e.spawn + "'");
      }
      var back = target.exits.some(function (x) { return x.to === id; });
      if (!back) problems.push(id + ": " + label + " has no way back");

      if (e.mode === "door") {
        if (!e.prompt) problems.push(id + ": " + label + " has no prompt");
        if (W.blocked(m, e.x, e.y)) {
          problems.push(id + ": " + label + " is blocked where the player stands");
        }
        return;
      }
      for (var j = e.ty; j < e.ty + e.th; j++) {
        for (var i = e.tx; i < e.tx + e.tw; i++) {
          if (inBounds(m, i, j) && m.solid[j * m.w + i]) {
            problems.push(id + ": " + label + " has a solid tile in its walk gap");
          }
        }
      }
    });
  }

  // Every spawn, anchor, point and exit must be reachable from the first spawn.
  function checkReach(id, m, problems) {
    var names = Object.keys(m.spawns);
    if (names.length === 0) {
      problems.push(id + ": the map has no spawn");
      return;
    }
    var first = tileOf(m.spawns[names[0]]);
    var dist = distances(m, first.tx, first.ty, null);

    function reachedAt(tx, ty) {
      return inBounds(m, tx, ty) && dist[ty * m.w + tx] >= 0;
    }
    function reached(p) {
      var t = tileOf(p);
      return reachedAt(t.tx, t.ty);
    }

    names.forEach(function (n) {
      if (!reached(m.spawns[n])) {
        problems.push(id + ": spawn '" + n + "' cannot be reached from '" + names[0] + "'");
      }
    });
    Object.keys(m.anchors).forEach(function (n) {
      if (!reached(m.anchors[n])) problems.push(id + ": anchor '" + n + "' cannot be reached");
    });
    m.points.forEach(function (p) {
      if (!reached(p)) problems.push(id + ": point '" + p.id + "' cannot be reached");
    });
    m.exits.forEach(function (e) {
      var any = false;
      for (var j = e.ty; j < e.ty + e.th; j++) {
        for (var i = e.tx; i < e.tx + e.tw; i++) {
          if (reachedAt(i, j)) any = true;
        }
      }
      if (!any) problems.push(id + ": exit to '" + e.to + "' cannot be reached");
    });
  }

  // Every text key a map uses must exist in strings.js.
  function checkText(id, m, problems) {
    var keys = [m.nameKey];
    m.rooms.forEach(function (r) { keys.push(r.key); });
    m.points.forEach(function (p) {
      if (p.prompt) keys.push(p.prompt);
      if (p.observe) keys.push(p.observe);
    });
    m.exits.forEach(function (e) { if (e.prompt) keys.push(e.prompt); });

    var seen = {};
    keys.forEach(function (k) {
      if (!k || seen[k]) return;
      seen[k] = true;
      if (!S.Strings.has(k)) {
        problems.push(id + ": text key '" + k + "' is missing from strings.js");
      }
    });
  }

  // Desafio da água: the goal must be reachable, and the shortcut must lie on the
  // shortest route, so a route without it is longer. Prints both lengths in tiles.
  function checkRace(m, problems) {
    var race = m.race;
    if (!race) {
      problems.push("acude: no race route is defined");
      return;
    }
    var from = tileOf(race.start);
    var goal = tileOf(race.goal);
    var goalIndex = goal.ty * m.w + goal.tx;
    var zone = race.shortcut;

    var shortest = distances(m, from.tx, from.ty, null)[goalIndex];
    if (shortest < 0) {
      problems.push("acude: the race goal cannot be reached from the well");
      return;
    }

    var detour = distances(m, from.tx, from.ty, function (tx, ty) {
      return tx >= zone.tx && tx < zone.tx + zone.tw && ty >= zone.ty && ty < zone.ty + zone.th;
    })[goalIndex];

    if (detour < 0) {
      problems.push("acude: without the shortcut the race goal cannot be reached");
    } else if (detour <= shortest) {
      problems.push("acude: the shortcut does not make the race route shorter");
    }

    console.info("[Semente] race route in tiles: shortcut " + shortest +
      ", without it " + (detour < 0 ? "none" : detour) + ".");
  }

  function validate() {
    var problems = [];
    var maps = {};

    W.ids.forEach(function (id) {
      try {
        var m = W.load(id);
        if (m) maps[id] = m;
        else problems.push(id + ": unknown map");
      } catch (err) {
        problems.push(id + ": failed to build (" + err.message + ")");
      }
    });

    W.ids.forEach(function (id) {
      var m = maps[id];
      if (!m) return;
      try {
        checkArt(id, m, problems);
        checkSpots(id, m, problems);
        checkBeds(id, m, problems);
        checkPoints(id, m, problems);
        checkExits(id, m, maps, problems);
        checkReach(id, m, problems);
        checkText(id, m, problems);
      } catch (err) {
        problems.push(id + ": the check itself failed (" + err.message + ")");
      }
    });

    if (maps.acude) {
      try {
        checkRace(maps.acude, problems);
      } catch (err) {
        problems.push("acude: the race check failed (" + err.message + ")");
      }
    }

    if (problems.length) {
      console.warn("[Semente] map check: " + problems.length + " problem(s)");
      problems.forEach(function (p) { console.warn("  " + p); });
    } else {
      console.info("[Semente] map check: all six maps passed.");
    }
    return problems;
  }

  S.Maps.validate = validate;
})(window.Semente);
