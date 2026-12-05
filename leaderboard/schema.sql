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
