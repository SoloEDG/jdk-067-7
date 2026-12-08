import { roundLimit } from '../shared/clock';
import { DivergencePanel } from '../features/echoes';
import { Mission } from '../features/goals';
import { RelayStatus } from '../features/mechanisms';
import { Timeline } from '../features/recording';
import { Board, station } from '../features/scene';
import { TubeLab } from '../features/tube';
import { Controls } from './Controls';
import { useRelay } from './useRelay';

export function Workspace() {
  const { session, dispatch, turn, divergences, active, running, route } = useRelay();
  const { review, recording, tapes } = session;
  const { world } = turn;

  return <main className="workspace">
    <header className="masthead">
      <div className="brand"><span className="signal-logo" aria-hidden="true"><i /><i /><i /></span><h1>回声接力</h1></div>
      <div className="mast-controls">
        <div className="round" aria-label={`第 ${active} 轮，共 ${roundLimit} 轮`}>第 <b>{active}</b> / {roundLimit} 轮</div>
        <button type="button" className="secondary reset" onClick={() => {
          if (window.confirm('清空所有录制并重新开局？')) dispatch({ type: 'reset' });
        }} disabled={!recording && !tapes.length}>重新开局</button>
      </div>
    </header>
    <div className="game-layout">
      <section className="game-stage" aria-labelledby="stage-title">
        <header className="stage-head">
          <div><h2 id="stage-title">{station.name}</h2><p>点选地板或用方向键移动 · 信标旁按 E 拾取/交接 · 持信标站在「入」口按 E，经时间管回送三步</p></div>
          {recording && <span className={'recording-indicator ' + (running ? 'running' : '')}>
            {recording.paused ? '已暂停' : recording.edit ? '正在重录' : '正在录制'}
          </span>}
          {review && !recording && <span className="recording-indicator review">回放</span>}
        </header>
        <Board level={station} world={world} active={active} route={route} interactive={running}
          onTile={point => dispatch({ type: 'route', point })} />
        <div className="map-legend">
          <span><i className="legend-player" />当前角色</span>
          <span><i className="legend-ghost" />过去分身</span>
          <span><i className="legend-beacon" />信标</span>
          <span><i className="legend-tube" />时间管 入→受（−3 拍）</span>
          <span><i className="legend-exit">↗</i>出口</span>
        </div>
        <Controls active={active} world={world} total={tapes.length} recording={recording !== null}
          paused={recording?.paused ?? false} interval={recording?.edit?.interval}
          onStart={() => dispatch({ type: 'start' })} onPause={() => dispatch({ type: 'pause' })}
          onWait={() => dispatch({ type: 'wait-out' })} onInteract={() => dispatch({ type: 'queue', action: 'interact' })}
          onCancel={() => dispatch({ type: 'cancel-edit' })} />
        <p className="message" aria-live="polite">{session.message}</p>
      </section>
      <aside className="console">
        <Mission world={world} active={active} />
        <RelayStatus world={world} active={active} tube={station.tube} />
        <DivergencePanel divergences={divergences} canSeek={review !== null && recording === null}
          onSeek={tick => dispatch({ type: 'seek', tick })} />
      </aside>
    </div>
    <TubeLab tapes={session.tapes} />
    <Timeline tapes={tapes} live={recording?.turn.recorded ?? null}
      active={active} selected={review?.active ?? null} tick={world.tick} running={recording !== null}
      onSelect={id => dispatch({ type: 'select', id })} onSeek={tick => dispatch({ type: 'seek', tick })}
      onReplace={(id, interval) => dispatch({ type: 'edit', id, interval })} />
  </main>;
}
