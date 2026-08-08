-- Required: Partial index for churn risk detection (active members only)
CREATE INDEX IF NOT EXISTS idx_members_churn_risk
  ON members (last_checkin_at)
  WHERE status = 'active';

-- Supporting index for gym-level member queries
CREATE INDEX IF NOT EXISTS idx_members_gym_id ON members (gym_id);

-- Required: BRIN index for time-series range queries
CREATE INDEX IF NOT EXISTS idx_checkins_time_brin ON checkins USING BRIN (checked_in);

-- Required: Composite index for live occupancy query
CREATE INDEX IF NOT EXISTS idx_checkins_live_occupancy
  ON checkins (gym_id, checked_out)
  WHERE checked_out IS NULL;

-- Index for member-level checkin history
CREATE INDEX IF NOT EXISTS idx_checkins_member ON checkins (member_id, checked_in DESC);

-- Required: Composite index for today's revenue query
CREATE INDEX IF NOT EXISTS idx_payments_gym_date
  ON payments (gym_id, paid_at DESC);

-- Supporting index for cross-gym revenue comparison
CREATE INDEX IF NOT EXISTS idx_payments_date ON payments (paid_at DESC);

-- Required: Partial index for active anomalies
CREATE INDEX IF NOT EXISTS idx_anomalies_active ON anomalies (gym_id, detected_at DESC) WHERE resolved = FALSE;

-- Required: Materialized view for peak hours heatmap
CREATE MATERIALIZED VIEW IF NOT EXISTS gym_hourly_stats AS
  SELECT
    gym_id,
    EXTRACT(DOW FROM checked_in)::INTEGER AS day_of_week,
    EXTRACT(HOUR FROM checked_in)::INTEGER AS hour_of_day,
    COUNT(*) AS checkin_count
  FROM checkins
  WHERE checked_in >= NOW() - INTERVAL '7 days'
  GROUP BY gym_id, day_of_week, hour_of_day;

CREATE UNIQUE INDEX IF NOT EXISTS idx_gym_hourly_stats_unique ON gym_hourly_stats (gym_id, day_of_week, hour_of_day);
