import React, { useState, useEffect, useRef } from 'react';
import AfterlightMission from './AfterlightMission';
import { AFTERLIGHT_ENDINGS, type AfterlightEnding } from './afterlight';
import MatrixSoundtrack from './MatrixSoundtrack';
import Level1NexusDefense from './Level1NexusDefense';
import Level2SyndicateSiege from './Level2SyndicateSiege';
import Level3SovereignConscience from './Level3SovereignConscience';
import UniverseMap, { SECTORS } from './UniverseMap';
import SectorCampaignMission from './SectorCampaignMission';
import { isCampaignMissionLevel } from './campaignMissionData';
import { useConscience } from './ConscienceProvider';
import { reportArcadePoints } from '../../../components/ArcadePoints';
import { freshMatrixProgress, isAfterlightUnlocked, parseMatrixProgress, recordAfterlightVictory, recordMatrixVictory, serializeMatrixProgress } from './progress';
import type { MatrixCampaignProgress } from './progress';
import './cosmic-strategy.css';

const AFTERLIGHT_LEVEL = SECTORS.length + 1;
const CAMPAIGN_ACTS = SECTORS.map((sector) => sector.name);

export default function MatrixOfConscienceApp({ initialLevel = 0 }: { initialLevel?: number }) {
  const [level, setLevel] = useState(initialLevel);
  return (
    <>
      <CampaignScreen initialLevel={initialLevel} level={level} setLevel={setLevel} />
      <MatrixSoundtrack level={level} />
    </>
  );
}

function CampaignScreen({ initialLevel, level, setLevel }: { initialLevel: number; level: number; setLevel: (level: number) => void }) {
  const { userLevel, setUserLevel, cosmicLogs, sectorControl, factions } = useConscience();
  const [selectedSector, setSelectedSector] = useState(initialLevel || 1);
  const [progress, setProgress] = useState(freshMatrixProgress);
  const briefingTitle = useRef<HTMLHeadingElement>(null);
  const { checkpointLevel, completedLevels, afterlightEnding } = progress;
  const afterlightUnlocked = isAfterlightUnlocked(progress, SECTORS.length);
  const selectedSectorData = SECTORS.find((sector) => sector.id === selectedSector) ?? SECTORS[0];
  const selectedMissionLevel = selectedSectorData.id;

  useEffect(() => {
    try {
      const savedProgress = localStorage.getItem('moc-progress');
      const saved = parseMatrixProgress(savedProgress, SECTORS.length);
      setProgress(saved);
      if (!initialLevel) setSelectedSector(saved.checkpointLevel);
      setUserLevel(Math.min(saved.completedLevels.length + 1, SECTORS.length));
    } catch (e) {
      console.error('Failed to load level progress:', e);
    }
  }, [initialLevel]);

  const saveProgress = (next: MatrixCampaignProgress) => {
    setProgress(next);
    try {
      localStorage.setItem('moc-progress', serializeMatrixProgress(next));
    } catch (e) {
      console.error('Failed to save level progress:', e);
    }
  };

  const resetProgress = () => {
    if (window.confirm('Reset the campaign journal and checkpoint? This also resets Afterlight access and its saved ending. The ten main sectors, scores, and badges stay available.')) {
      saveProgress(freshMatrixProgress());
      setUserLevel(1);
      setSelectedSector(1);
      setLevel(0);
    }
  };

  const handleSelectSector = (sectorId: number) => {
    setSelectedSector(sectorId);
  };

  const completeLevel = (completedLevel: number) => {
    const next = recordMatrixVictory(progress, completedLevel, SECTORS.length);
    saveProgress(next);
    setUserLevel(Math.min(next.completedLevels.length + 1, SECTORS.length));
    setSelectedSector(next.checkpointLevel);
    setLevel(0);
    reportArcadePoints('matrix', next.completedLevels.length, 12_000, {
      progress: next.completedLevels.length,
      eventId: `matrix:sector:${completedLevel}`,
    });
  };

  // Level selector / Galaxy Map UI
  if (level === 0) {
    return (
      <div className="universe-map-container">
        <header className="universe-header">
          <div className="universe-eyebrow">THE CONSCIENCE CAMPAIGN</div>
          <h1>Matrix of Conscience</h1>
          <p className="universe-intro">
            A broken beacon divides the star grid. Reconnect ten sectors through courage, trust, and alliances that can outlast a war. Choose any of the ten sectors and start playing.
          </p>
          <div className="campaign-status">
            <div className="campaign-status-copy">
              <span>ALL {SECTORS.length} SECTORS OPEN</span>
              <strong>Saved checkpoint · {CAMPAIGN_ACTS[checkpointLevel - 1]}</strong>
            </div>
            <div className="overlord-level">
              <span>OVERLORD LEVEL</span>
              <strong>{userLevel}</strong>
            </div>
          </div>
        </header>

        <div className="strategy-layout">
          <section className="strategy-map-column" aria-label="Sector deployment map">
            <div className="map-instructions">Pick a sector, then deploy.</div>
            <UniverseMap selectedSectorId={selectedSector} onSelectSector={handleSelectSector} />
            <div className="map-legend" aria-label="Map legend">
              <span><i className="legend-swatch legend-open" />Connected sector</span>
              <span><i className="legend-swatch legend-boss" />Sovereign encounter</span>
            </div>
          </section>

          <aside className="faction-panel" aria-label="Campaign briefing and faction telemetry">
            <section className="mission-briefing" aria-labelledby="mission-briefing-title" aria-live="polite">
              <div className="mission-briefing-kicker">
                <span>{selectedSectorData.chapter}</span>
                {selectedSectorData.isBoss && <span className="boss-tag">SOVEREIGN</span>}
              </div>
              <h2 id="mission-briefing-title" tabIndex={-1} ref={briefingTitle}>{selectedSectorData.name}</h2>
              <p>{selectedSectorData.transmission}</p>
              <div className="mission-objective">
                <span>OBJECTIVE</span>
                <strong>{selectedSectorData.objective}</strong>
              </div>
              <button
                className="mission-deploy-button"
                type="button"
                onClick={() => setLevel(selectedMissionLevel)}
              >
                {`Deploy to level ${selectedMissionLevel}`}
                <span aria-hidden="true">→</span>
              </button>
            </section>

            <section className="campaign-journal" aria-labelledby="campaign-journal-title">
              <h2 id="campaign-journal-title">Campaign journal</h2>
              <p aria-live="polite">{completedLevels.length} of {SECTORS.length} sectors cleared</p>
              <p>Victories are recorded here. Every sector stays open for exploration and replay.</p>
              <ol>
                {SECTORS.map(sector => {
                  const cleared = completedLevels.includes(sector.id);
                  return (
                    <li key={sector.id}>
                      <button type="button" aria-pressed={selectedSector === sector.id} onClick={() => {
                        handleSelectSector(sector.id);
                        briefingTitle.current?.focus();
                      }}>
                        <span>{sector.name}</span><small>{cleared ? 'Cleared' : 'Open'}</small>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </section>

            <section className="campaign-journal" aria-labelledby="afterlight-journal-title">
              <h2 id="afterlight-journal-title">Afterlight</h2>
              {afterlightUnlocked ? (
                <>
                  <p>{afterlightEnding
                    ? `Cleared · ${AFTERLIGHT_ENDINGS[afterlightEnding].label}`
                    : 'Campaign cleared. A distress call has reached the restored star grid.'}</p>
                  <button className="mission-deploy-button" type="button" onClick={() => setLevel(AFTERLIGHT_LEVEL)}>
                    {afterlightEnding ? 'Replay Afterlight' : 'Deploy to Afterlight'}
                  </button>
                </>
              ) : (
                <p>Bonus level locked. Clear all {SECTORS.length} sectors to unlock the epilogue and its 16-move Signal Blackout challenge.</p>
              )}
            </section>

            <div className="faction-section">
              <h3 className="faction-heading">Faction Control</h3>
              <div className="faction-list">
                {Object.keys(factions).map(key => {
                  const f = factions[key as keyof typeof factions];
                  const controlledSectors = Object.keys(sectorControl).filter(
                    sKey => sectorControl[parseInt(sKey)] === key
                  ).length;

                  return (
                    <div key={key} className="faction-card" style={{ borderLeft: `3px solid ${f.color}` }}>
                      <div className="faction-card-heading">
                        <span>{f.name}</span>
                        <span className="faction-sector-count">{controlledSectors} Sectors</span>
                      </div>
                      <p>{f.special}</p>
                    </div>
                  );
                })}
              </div>

              <h3 className="telemetry-heading">Telemetry Logs</h3>
              <div className="cosmic-log-panel" aria-live="polite">
                {cosmicLogs.map((log, idx) => (
                  <div key={idx} className="cosmic-log-entry">{log}</div>
                ))}
              </div>
            </div>

            <div className="map-actions">
              <a className="arcade-hub-link" href="/arcade/cert-arena">Optional CompTIA quiz</a>
              <a className="arcade-hub-link" href="/arcade/bible-quiz">Optional Bible quiz</a>
              <button className="reset-progress-button" type="button" onClick={resetProgress}>
                Reset campaign journal
              </button>
              <a className="arcade-hub-link" href="/arcade/classics/multiverse">Standalone Multiverse Arcade</a>
              <a className="arcade-hub-link" href="/arcade/classics/matrix-lore">Matrix Story Archive</a>
              <a className="arcade-hub-link" href="/arcade">Back to Arcade Hub</a>
            </div>
          </aside>
        </div>
      </div>
    );
  }

  if (level === AFTERLIGHT_LEVEL && afterlightUnlocked) {
    return (
      <AfterlightMission
        onBack={() => setLevel(0)}
        onVictory={(ending: AfterlightEnding) => {
          saveProgress(recordAfterlightVictory(progress, ending, SECTORS.length));
          reportArcadePoints('matrix', 11, 12_000, { progress: 10, detail: 'afterlight', eventId: 'matrix:afterlight' });
        }}
      />
    );
  }

  // Render Level 1
  if (level === 1) {
    return (
      <Level1NexusDefense
        onBack={() => setLevel(0)}
        onVictory={() => completeLevel(1)}
      />
    );
  }

  // Render Level 2
  if (level === 2) {
    return (
      <Level2SyndicateSiege
        onBack={() => setLevel(0)}
        onVictory={() => completeLevel(2)}
        sectorId={selectedSector}
      />
    );
  }

  // Render Level 3
  if (level === 3) {
    return (
      <div style={{ width: '100vw', height: '100vh', position: 'relative', background: '#030307' }}>
        <button
          onClick={() => setLevel(0)}
          style={{
            position: 'absolute',
            top: '12px',
            right: '12px',
            zIndex: 9999,
            background: 'rgba(30, 41, 59, 0.75)',
            border: '1px solid rgba(0, 242, 255, 0.3)',
            color: '#00f2ff',
            padding: '0.45rem 1rem',
            borderRadius: '999px',
            fontFamily: 'monospace',
            fontWeight: 'bold',
            fontSize: '0.8rem',
            cursor: 'pointer',
            boxShadow: '0 0 10px rgba(0, 242, 255, 0.2)'
          }}
        >
          ← Sector Map
        </button>
          <Level3SovereignConscience
            sectorId={selectedSector}
            onBack={() => setLevel(0)}
            onVictory={() => completeLevel(3)}
          />
      </div>
    );
  }

  if (isCampaignMissionLevel(level)) {
    return (
      <SectorCampaignMission
        level={level}
        sector={selectedSectorData}
        onBack={() => setLevel(0)}
        onVictory={() => completeLevel(level)}
      />
    );
  }

  return null;
}
