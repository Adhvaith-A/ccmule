/* ═══════════════════════════════════════════════════════════════════
   SENTINEL-FIN // ML Intelligence Message Library
   Phase-keyed reasoning messages for 10 attack types
   ═══════════════════════════════════════════════════════════════════ */

const ATTACK_MESSAGES = {
  'fan-in': [
    { phase: 1, level: 'info',  text: 'ACC-{id} exhibits baseline transaction patterns. Establishing profile.' },
    { phase: 2, level: 'info',  text: 'Inbound edge count rising. Monitoring indegree velocity for {hub}.' },
    { phase: 3, level: 'warn',  text: 'Indegree centrality for {hub} exceeds 3σ threshold. Flagging for aggregation analysis.' },
    { phase: 4, level: 'warn',  text: 'Fan-in topology confirmed: {n} source accounts routing to single endpoint. Reclassifying.' },
    { phase: 5, level: 'crit',  text: 'Aggregate inflow ${amount} matches known mule accumulation signature. Confidence: {score}%.' },
    { phase: 6, level: 'crit',  text: 'FAN-IN MULE NETWORK CONFIRMED. SAR trigger recommended. {n} accounts flagged.' },
  ],
  'fan-out': [
    { phase: 1, level: 'info',  text: 'ACC-{id} shows normal outbound activity. Monitoring outdegree.' },
    { phase: 2, level: 'info',  text: 'Outdegree velocity increasing. {hub} distributing to {n} endpoints.' },
    { phase: 3, level: 'warn',  text: 'Disbursement velocity anomaly detected. {hub} outdegree exceeds population 95th percentile.' },
    { phase: 4, level: 'warn',  text: 'Fan-out dispersal confirmed: ${amount} distributed across {n} accounts in {t} minutes.' },
    { phase: 5, level: 'crit',  text: 'Rapid re-dispersal pattern locked. Source account {hub} identified as distributor mule.' },
    { phase: 6, level: 'crit',  text: 'FAN-OUT DISPERSAL NETWORK CONFIRMED. {n} recipient accounts flagged for review.' },
  ],
  'layering': [
    { phase: 1, level: 'info',  text: 'Sequential transfer pathway detected. Monitoring chain depth.' },
    { phase: 2, level: 'info',  text: 'Sequential transfer detected: {chain}. Hop count: {n}.' },
    { phase: 3, level: 'warn',  text: 'Amount consistency across {n} hops: σ={val}. Layering signature emerging.' },
    { phase: 4, level: 'warn',  text: 'Obfuscation depth calculated: {n} hops across {channels} channels.' },
    { phase: 5, level: 'crit',  text: 'Chain topology locked. Placement → Layering → Integration pathway identified. ${amount} total.' },
    { phase: 6, level: 'crit',  text: 'LAYERING CHAIN CONFIRMED. {n}-hop transfer chain mapped. SAR filing recommended.' },
  ],
  'smurfing': [
    { phase: 1, level: 'info',  text: 'Micro-transaction cluster detected from {hub}. Count: {n} in monitoring window.' },
    { phase: 2, level: 'info',  text: 'Transaction cluster below reporting threshold detected. Count: {n} in {t} minutes.' },
    { phase: 3, level: 'warn',  text: 'Uniform sub-threshold amounts from {n} distinct transactions. Smurfing probability: {score}%.' },
    { phase: 4, level: 'warn',  text: 'Structuring evasion pattern confirmed. {n} transactions averaging ${amount} each.' },
    { phase: 5, level: 'crit',  text: 'Cumulative sub-threshold total: ${amount}. Individual amounts designed to avoid BSA reporting.' },
    { phase: 6, level: 'crit',  text: 'SMURFING PATTERN CONFIRMED. {n} structured transactions flagged. Total exposure: ${amount}.' },
  ],
  'shell-company': [
    { phase: 1, level: 'info',  text: 'Circular fund flow detected between {n} accounts. Monitoring loop integrity.' },
    { phase: 2, level: 'info',  text: 'Round-trip transaction confirmed: funds returning to originator via {n} intermediaries.' },
    { phase: 3, level: 'warn',  text: 'Self-referential payment loop identified. Amount conservation: {score}% across cycle.' },
    { phase: 4, level: 'warn',  text: 'Shell entity characteristics: shared device {device}, rapid cycling, minimal external activity.' },
    { phase: 5, level: 'crit',  text: 'Closed-loop money circuit confirmed. ${amount} cycling through {n} shell accounts.' },
    { phase: 6, level: 'crit',  text: 'SHELL COMPANY LOOP CONFIRMED. Circular transaction ring mapped. {n} accounts flagged.' },
  ],
  'trade-based': [
    { phase: 1, level: 'info',  text: 'Cross-channel transaction burst detected from {hub}. Monitoring channel diversity.' },
    { phase: 2, level: 'info',  text: 'Multi-channel disbursement: {channels} channels used in {t}-minute window.' },
    { phase: 3, level: 'warn',  text: 'Channel-switching velocity anomaly: {n} channel transitions in rapid succession.' },
    { phase: 4, level: 'warn',  text: 'Trade-based laundering signature: cross-channel bridge pattern confirmed for {hub}.' },
    { phase: 5, level: 'crit',  text: 'Cross-channel exposure: ${amount} moved through {channels} channels. Integration phase detected.' },
    { phase: 6, level: 'crit',  text: 'TRADE-BASED LAUNDERING CONFIRMED. Multi-channel bridge pattern flagged. {n} accounts involved.' },
  ],
  'loan-back': [
    { phase: 1, level: 'info',  text: 'Dormant account activation detected: {id} resuming activity after extended inactivity.' },
    { phase: 2, level: 'info',  text: 'Sudden high-value outflow from previously dormant {id}. Behavioral baseline violated.' },
    { phase: 3, level: 'warn',  text: 'Return-path pattern detected: funds flowing back toward originating geography.' },
    { phase: 4, level: 'warn',  text: 'Loan-back topology: {hub} receiving boomerang transfers. Amount: ${amount}.' },
    { phase: 5, level: 'crit',  text: 'Integration-phase return flow confirmed. {n} transactions completing round-trip.' },
    { phase: 6, level: 'crit',  text: 'LOAN-BACK PATTERN CONFIRMED. Dormant activation + return flow mapped. {n} accounts flagged.' },
  ],
  'mule-chain': [
    { phase: 1, level: 'info',  text: 'Device fingerprint anomaly: {n} accounts sharing device {device}.' },
    { phase: 2, level: 'info',  text: 'Shared device cluster expanding. {n} accounts linked to single hardware profile.' },
    { phase: 3, level: 'warn',  text: 'Sequential human-hop chain detected. Mule handoff pattern across {n} shared-device accounts.' },
    { phase: 4, level: 'warn',  text: 'Mule chain topology confirmed: ${amount} passing through {n} human-controlled nodes.' },
    { phase: 5, level: 'crit',  text: 'Coordinated mule network identified. Device cluster + sequential transfers = organized operation.' },
    { phase: 6, level: 'crit',  text: 'MULE CHAIN CONFIRMED. {n} accounts in coordinated handoff chain. Device: {device}.' },
  ],
  'structuring': [
    { phase: 1, level: 'info',  text: 'New account {id} created. Monitoring early transaction velocity.' },
    { phase: 2, level: 'info',  text: 'Early-stage volume spike: {n} transactions in first {t} minutes of account life.' },
    { phase: 3, level: 'warn',  text: 'Threshold-proximity structuring: transaction amounts clustering near ${amount} reporting limit.' },
    { phase: 4, level: 'warn',  text: 'Structuring pattern confirmed: {n} transactions designed to stay below BSA thresholds.' },
    { phase: 5, level: 'crit',  text: 'Aggregate structured amount: ${amount}. Pattern consistent with deliberate threshold evasion.' },
    { phase: 6, level: 'crit',  text: 'STRUCTURING CONFIRMED. Early-stage volume spike + threshold proximity. {n} transactions flagged.' },
  ],
  'rapid-cycling': [
    { phase: 1, level: 'info',  text: 'Behavioral drift detected: {id} deviation from established baseline exceeds threshold.' },
    { phase: 2, level: 'info',  text: 'Bidirectional transaction velocity anomaly: {n} round-trips in {t} seconds.' },
    { phase: 3, level: 'warn',  text: 'Cycle frequency {hz}Hz between {a} and {b}. Rapid cycling signature confirmed.' },
    { phase: 4, level: 'warn',  text: 'Rapid cycling mesh density increasing. {n} bidirectional edges detected.' },
    { phase: 5, level: 'crit',  text: 'High-frequency cycling confirmed: ${amount} oscillating at {hz}Hz. Wash trading pattern.' },
    { phase: 6, level: 'crit',  text: 'RAPID CYCLING CONFIRMED. Bidirectional transaction mesh mapped. {n} accounts involved.' },
  ],
};

/* Attack type metadata — colors & display names */
const ATTACK_META = {
  'fan-in':        { color: '#2563EB', display: 'FAN-IN AGGREGATION',      short: 'FAN-IN' },
  'fan-out':       { color: '#D97706', display: 'FAN-OUT DISPERSAL',       short: 'FAN-OUT' },
  'layering':      { color: '#0F172A', display: 'LAYERING CHAIN',          short: 'LAYERING' },
  'smurfing':      { color: '#059669', display: 'SMURFING',                short: 'SMURFING' },
  'shell-company': { color: '#64748B', display: 'SHELL COMPANY LOOP',      short: 'SHELL CO' },
  'trade-based':   { color: '#3B82F6', display: 'TRADE-BASED LAUNDERING',  short: 'TRADE' },
  'loan-back':     { color: '#F59E0B', display: 'LOAN-BACK',               short: 'LOAN-BACK' },
  'mule-chain':    { color: '#DC2626', display: 'MULE CHAIN',              short: 'MULE CHAIN' },
  'structuring':   { color: '#EAB308', display: 'STRUCTURING',             short: 'STRUCT' },
  'rapid-cycling': { color: '#94A3B8', display: 'RAPID CYCLING',           short: 'RAPID' },
};

/* Backend attack name → semantic key */
const BACKEND_ATTACK_MAP = {
  'Fan-In Pattern':                'fan-in',
  'Fan-Out Pattern':               'fan-out',
  'Circular Transaction Ring':     'shell-company',
  'High-Velocity Transfer Chain':  'layering',
  'Cross-Channel Burst Behavior':  'trade-based',
  'Shared Device Cluster':         'mule-chain',
  'Sudden Behavioral Drift':       'rapid-cycling',
  'Early-Stage Volume Spike':      'structuring',
  'Smurfing Pattern':              'smurfing',
  'Dormant Account Activation':    'loan-back',
};

/* Node state hierarchy (index = severity) */
const NODE_STATES = ['clean','monitoring','suspicious','flagged','mule','confirmed'];

const NODE_STATE_STYLES = {
  clean:       { fill: '#475569', stroke: '#1E293B', glow: 'none' },
  monitoring:  { fill: '#94A3B8', stroke: '#475569', glow: 'none' },
  suspicious:  { fill: '#D97706', stroke: '#92400E', glow: 'url(#glow-amber)' },
  flagged:     { fill: '#EA580C', stroke: '#9A3412', glow: 'url(#glow-amber)' },
  mule:        { fill: '#EF4444', stroke: '#991B1B', glow: 'url(#glow-red)' },
  confirmed:   { fill: '#DC2626', stroke: '#7F1D1D', glow: 'url(#glow-red)' },
  source:      { fill: '#3B82F6', stroke: '#1D4ED8', glow: 'url(#glow-cyan)' },
  hub:         { fill: '#6366F1', stroke: '#4338CA', glow: 'url(#glow-purple)' },
};

const EDGE_STYLES = {
  clean:        { stroke: '#94A3B8', width: 1,   dash: '' },
  suspicious:   { stroke: '#D97706', width: 1.5, dash: '' },
  flagged:      { stroke: '#EA580C', width: 2,   dash: '6,3' },
  mule:         { stroke: '#EF4444', width: 2.5, dash: '', flow: true },
  layering:     { stroke: '#64748B', width: 1.5, dash: '8,4' },
  smurfing:     { stroke: '#059669', width: 1,   dash: '3,3' },
  'shell-loop': { stroke: '#4F46E5', width: 2,   dash: '5,5' },
  'rapid-cycling': { stroke: '#64748B', width: 2, dash: '', bidir: true },
};

function interpolateMessage(template, vars) {
  let msg = template;
  for (const [k, v] of Object.entries(vars)) {
    msg = msg.replace(new RegExp(`\\{${k}\\}`, 'g'), v);
  }
  return msg;
}

function getAttackMessages(attackType, phase, vars = {}) {
  const msgs = ATTACK_MESSAGES[attackType];
  if (!msgs) return [];
  return msgs
    .filter(m => m.phase <= phase)
    .map(m => ({
      ...m,
      text: interpolateMessage(m.text, vars),
    }));
}

function getPhaseMessage(attackType, phase, vars = {}) {
  const msgs = ATTACK_MESSAGES[attackType];
  if (!msgs) return null;
  const msg = msgs.find(m => m.phase === phase);
  if (!msg) return null;
  return {
    ...msg,
    text: interpolateMessage(msg.text, vars),
  };
}
