-- Four public fictional calls per UTC day, independent of score retention.
-- A later generator deployment must never silently replace a published call.
CREATE TABLE IF NOT EXISTS daily_seeds (
  day TEXT NOT NULL,
  tier INTEGER NOT NULL CHECK(tier BETWEEN 1 AND 4),
  seed TEXT NOT NULL UNIQUE,
  generator INTEGER NOT NULL,
  snapshot TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(day,tier)
);
CREATE TRIGGER IF NOT EXISTS daily_seeds_keep_update BEFORE UPDATE ON daily_seeds BEGIN
  SELECT RAISE(ABORT,'Published daily calls are immutable');
END;
CREATE TRIGGER IF NOT EXISTS daily_seeds_keep_delete BEFORE DELETE ON daily_seeds BEGIN
  SELECT RAISE(ABORT,'Published daily calls are immutable');
END;

-- One best performance per UTC date, tier and pseudonymous browser.
-- No incident traces, wall-clock timestamps, profile data or IP addresses.
CREATE TABLE IF NOT EXISTS runs (
  day TEXT NOT NULL,
  tier INTEGER NOT NULL CHECK(tier BETWEEN 1 AND 4),
  player TEXT NOT NULL,
  score REAL NOT NULL,
  accuracy REAL NOT NULL,
  completion REAL NOT NULL,
  time_ms INTEGER NOT NULL CHECK(time_ms >= 0),
  PRIMARY KEY(day,tier,player)
);
CREATE INDEX IF NOT EXISTS by_performance ON runs
  (day,tier,score DESC,accuracy DESC,completion DESC,time_ms ASC,player ASC);

-- Read totals from score bins instead of scanning the entire board on every view.
-- The individual rank query only needs to count ties within the same score bin.
CREATE TABLE IF NOT EXISTS score_counts (
  day TEXT NOT NULL,
  tier INTEGER NOT NULL,
  score REAL NOT NULL,
  n INTEGER NOT NULL,
  PRIMARY KEY(day,tier,score)
);
CREATE TRIGGER IF NOT EXISTS count_new AFTER INSERT ON runs BEGIN
  INSERT INTO score_counts(day,tier,score,n) VALUES(NEW.day,NEW.tier,NEW.score,1)
    ON CONFLICT(day,tier,score) DO UPDATE SET n=n+1;
END;
CREATE TRIGGER IF NOT EXISTS count_change AFTER UPDATE OF score ON runs WHEN OLD.score<>NEW.score BEGIN
  UPDATE score_counts SET n=n-1 WHERE day=OLD.day AND tier=OLD.tier AND score=OLD.score;
  DELETE FROM score_counts WHERE day=OLD.day AND tier=OLD.tier AND score=OLD.score AND n=0;
  INSERT INTO score_counts(day,tier,score,n) VALUES(NEW.day,NEW.tier,NEW.score,1)
    ON CONFLICT(day,tier,score) DO UPDATE SET n=n+1;
END;
CREATE TRIGGER IF NOT EXISTS count_remove AFTER DELETE ON runs BEGIN
  UPDATE score_counts SET n=n-1 WHERE day=OLD.day AND tier=OLD.tier AND score=OLD.score;
  DELETE FROM score_counts WHERE day=OLD.day AND tier=OLD.tier AND score=OLD.score AND n=0;
END;

-- Trial ratings persist independently of the rolling daily best scores.
CREATE TABLE IF NOT EXISTS ratings (
  player TEXT PRIMARY KEY,
  rating INTEGER NOT NULL DEFAULT 1000,
  played INTEGER NOT NULL DEFAULT 0,
  title TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS rating_order ON ratings(rating DESC,player);
CREATE TABLE IF NOT EXISTS attempts (
  id INTEGER PRIMARY KEY,
  player TEXT NOT NULL REFERENCES ratings(player) ON DELETE CASCADE,
  day TEXT NOT NULL,
  tier INTEGER NOT NULL CHECK(tier BETWEEN 1 AND 4),
  initial INTEGER NOT NULL,
  delta INTEGER NOT NULL,
  settled INTEGER NOT NULL DEFAULT 0,
  score INTEGER,
  time_ms INTEGER,
  comeback INTEGER NOT NULL DEFAULT 0,
  UNIQUE(player,day,tier)
);
CREATE INDEX IF NOT EXISTS attempt_history ON attempts(player,id DESC);

-- Book a loss immediately. Only the first settlement can award points back.
CREATE TRIGGER IF NOT EXISTS rated_open AFTER INSERT ON attempts BEGIN
  UPDATE ratings SET rating=rating+NEW.delta,played=played+1 WHERE player=NEW.player;
END;
CREATE TRIGGER IF NOT EXISTS rated_close AFTER UPDATE OF settled ON attempts
WHEN OLD.settled=0 AND NEW.settled=1 BEGIN
  UPDATE ratings SET rating=rating+NEW.delta-OLD.delta WHERE player=NEW.player;
  INSERT INTO runs(day,tier,player,score,accuracy,completion,time_ms)
    SELECT NEW.day,NEW.tier,NEW.player,NEW.score,NEW.score,100,NEW.time_ms WHERE NEW.score IS NOT NULL
    ON CONFLICT(day,tier,player) DO UPDATE SET
      score=excluded.score,accuracy=excluded.accuracy,completion=100,time_ms=excluded.time_ms
    WHERE (excluded.score,excluded.time_ms*-1)>(runs.score,runs.time_ms*-1);
END;
-- Preserve comeback achievements when old daily scores expire.
CREATE TRIGGER IF NOT EXISTS comeback_new AFTER INSERT ON runs BEGIN
  UPDATE attempts SET comeback=MAX(comeback,1+(NEW.score=100))
    WHERE player=NEW.player AND day=NEW.day AND tier=NEW.tier AND settled=1 AND score IS NULL;
END;
CREATE TRIGGER IF NOT EXISTS comeback_better AFTER UPDATE OF score ON runs BEGIN
  UPDATE attempts SET comeback=MAX(comeback,1+(NEW.score=100))
    WHERE player=NEW.player AND day=NEW.day AND tier=NEW.tier AND settled=1 AND score IS NULL;
END;
