import { attackSpec, defenseWindow, type Attack, type FighterId } from './rules';

export type DefenseDrill = 'parry' | 'block' | 'dodge';
type TrainingOutcome = 'success' | 'early' | 'late' | 'miss';
type TrainingContact = 'hit' | 'block' | 'parry' | 'break';

const preparationTicks = 60;
const feedbackTicks = 90;
const lateGraceTicks = 12;
const sequence = [
  { attack: 'heavy', warning: 28 },
  { attack: 'jab', warning: 32 },
  { attack: 'heavy', warning: 23 },
  { attack: 'jab', warning: 26 },
] as const;

export class DefenseTraining {
  phase: 'ready' | 'telegraph' | 'result' = 'ready';
  started = 0;
  until = preparationTicks;
  attack?: Attack;
  impact?: number;
  outcome?: TrainingOutcome;
  attempts = 0;
  successes = 0;

  private windup?: number;
  private attemptedAt?: number;
  private dodgedAt?: number;
  private contact?: TrainingContact;
  private heldGuard = false;

  constructor(readonly drill: DefenseDrill) {}

  advance(tick: number, opponent: FighterId) {
    if (tick < this.until) return false;
    if (this.phase === 'result') {
      this.phase = 'ready';
      this.started = tick;
      this.until = tick + preparationTicks;
      this.attack = undefined;
      this.impact = undefined;
      this.windup = undefined;
      this.outcome = undefined;
      this.attemptedAt = undefined;
      this.dodgedAt = undefined;
      this.contact = undefined;
      this.heldGuard = false;
      return true;
    }
    if (this.phase === 'ready') {
      const beat = sequence[this.attempts % sequence.length];
      this.phase = 'telegraph';
      this.started = tick;
      this.attack = beat.attack;
      this.windup = tick + beat.warning;
      this.impact = this.windup + attackSpec(beat.attack, opponent).active;
      this.until = this.impact + lateGraceTicks;
    }
    return false;
  }

  attackAt(tick: number) {
    return this.phase === 'telegraph' && this.windup === tick ? this.attack : undefined;
  }

  trackInput(tick: number, guard: boolean, action: 'dodge' | 'parry' | undefined) {
    if (this.phase === 'result') return;
    const pressed = this.drill === 'block'
      ? guard && (this.impact === undefined || tick <= this.impact || !this.heldGuard)
      : action === this.drill;
    if (pressed) this.attemptedAt = tick;
    this.heldGuard = guard;
  }

  trackDodge(tick: number) { this.dodgedAt ??= tick; }
  trackContact(contact: TrainingContact) { this.contact = contact; }

  finishAttempt(tick: number) {
    const impact = this.impact;
    if (this.phase !== 'telegraph' || impact === undefined || tick < this.until) return;
    const window = this.drill === 'block' ? 0 : defenseWindow[this.drill];
    const dodgeAge = this.dodgedAt === undefined ? 0 : impact - this.dodgedAt;
    const success = this.drill === 'dodge'
      ? this.contact === undefined && dodgeAge >= 1 && dodgeAge <= defenseWindow.dodge
      : this.contact === this.drill;

    const attempt = this.drill === 'dodge' ? this.dodgedAt ?? this.attemptedAt : this.attemptedAt;
    if (success) this.outcome = 'success';
    else if (attempt === undefined) this.outcome = 'miss';
    else if (attempt >= impact + (this.drill === 'block' ? 1 : 0)) this.outcome = 'late';
    else if (attempt < impact - window) this.outcome = 'early';
    else this.outcome = 'miss';

    this.attempts++;
    if (success) this.successes++;
    this.phase = 'result';
    this.started = tick;
    this.until = tick + feedbackTicks;
  }
}
