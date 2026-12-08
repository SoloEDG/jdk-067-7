export {
  TUBE_SPAN,
  resolvePerformance,
  compareCandidates,
  selectCandidate,
  evaluateCommitted,
  performanceFromTapes,
  beaconSummary,
  eventText,
  samePoint,
} from './lib/engine';
export type {
  TubePerformanceInput,
  TrackInput,
  TubeVerdict,
  Candidate,
  BeatLedger,
  BeatDiff,
  BeaconSummary,
  ContradictionReport,
  CommittedJudgment,
  SelectedRecording,
  TubeLedgerEvent,
  LedgerBeacon,
  ActorBeat,
  ChainNode,
} from './lib/engine';
export {
  tubePerformances,
  paradoxRecording,
  selfconsistentRecording,
  ambiguousRecording,
  defaultTubePerformance,
} from './lib/fixtures';
export { TubeLab } from './ui/TubeLab';
