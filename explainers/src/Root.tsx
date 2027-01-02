import React from 'react';
import {AbsoluteFill, Composition} from 'remotion';
import {CoolTest, COOL_FRAMES} from './three/CoolTest';
import {TodThree, TOD3_FRAMES} from './three/TodThree';
import {Turkey, TURKEY_FRAMES} from './three/Turkey';
import {LookTest, LOOK_FRAMES} from './sunny/LookTest';
import {CrimeLook} from './sunny/CrimeLook';
import {HowManyHits, hitsFrames} from './sunny/HowManyHits';
import hitsEp from '../episodes/how-many-hits.json';
import hitsTiming from '../episodes/how-many-hits.timing.json';
import {ButlerChair, chairFrames} from './sunny/ButlerChair';
import {JobFight1, jobFight1Frames} from './jobs/JobFight1';
import {JobFight2, jobFight2Frames} from './jobs/JobFight2';
import jf2Ep from '../episodes/job-fight-2.json';
import jf2Timing from '../episodes/job-fight-2.timing.json';
import {JobFight3, jobFight3Frames} from './jobs/JobFight3';
import {JobFight4, jobFight4Frames} from './jobs/JobFight4';
import {JobFight4Ep, jobFight4EpFrames} from './jobs/JobFight4Ep';
import {BrickTower, brickTowerFrames} from './world/BrickTower';
import itw1Ep from '../episodes/in-this-world-1.json';
import itw1Timing from '../episodes/in-this-world-1.timing.json';
import {ShadowDetective, shadowDetectiveFrames} from './world/ShadowDetective';
import {TownLook, TOWN_LOOK_FRAMES} from './world/TownLook';
import {DarkWindow, darkWindowFrames} from './world/DarkWindow';
import itw3Ep from '../episodes/in-this-world-3.json';
import itw3Timing from '../episodes/in-this-world-3.timing.json';
import itw2Ep from '../episodes/in-this-world-2.json';
import itw2Timing from '../episodes/in-this-world-2.timing.json';
import jf4Ep from '../episodes/job-fight-4.json';
import jf4Timing from '../episodes/job-fight-4.timing.json';
import {AnimeFight, ANIME_FIGHT_FRAMES} from './jobs/AnimeFight';
import {AnimeFight2, ANIME_FIGHT2_FRAMES} from './jobs/AnimeFight2';
import jf3Ep from '../episodes/job-fight-3.json';
import jf3Timing from '../episodes/job-fight-3.timing.json';
import jf1Ep from '../episodes/job-fight-1.json';
import jf1Timing from '../episodes/job-fight-1.timing.json';
import {JobFightTest, JOB_TEST_FRAMES} from './jobs/JobFightTest';
import chairEp from '../episodes/butler-chair.json';
import chairTiming from '../episodes/butler-chair.timing.json';
import {Poison, POISON_FRAMES} from './three/Poison';
import {Cheese, CHEESE_FRAMES} from './three/Cheese';
import {Pictogram, ArtKey} from './art/Pictograms';
import {LedText} from './lib/LedText';
import {SpeedTrap} from './speedtrap/SpeedTrap';
import {totalFrames, Episode} from './speedtrap/timeline';
import animals from '../episodes/animals-speeding.json';
import {ArtBox, Dandelion, Person, Tree, Car, House, Tornado} from './windtest/art';
import {WindTest} from './windtest/WindTest';
import {totalFrames as windFrames, WindEpisode, Timing} from './windtest/timeline';
import windEp from '../episodes/wind-survival.json';
import windTiming from '../episodes/wind-survival.timing.json';
import {FighterBox, Tulip, Sunflower, Deer, Face} from './fight/art';
import {Fight} from './fight/Fight';
import {totalFrames as fightFrames, FightEpisode, Timing as FightTiming} from './fight/timeline';
import tulipEp from '../episodes/tulip-vs-sunflower.json';
import tulipTiming from '../episodes/tulip-vs-sunflower.timing.json';
import jensenEp from '../episodes/jensen-vs-edison.json';
import jensenTiming from '../episodes/jensen-vs-edison.timing.json';
import {Odds} from './odds/Odds';
import {LiftArtSheet} from './lift/Sheet';
import {HordeArtSheet} from './horde/Sheet';
import {StoryArtSheet} from './story/Sheet';
import {LadderArtSheet} from './ladder/Sheet';
import {WhatIfArtSheet} from './whatif/Sheet';
import {Story} from './story/Story';
import {totalFrames as storyFrames, StoryEpisode} from './story/timeline';
import wojtekEp from '../episodes/wojtek-the-bear.json';
import wojtekTiming from '../episodes/wojtek-the-bear.timing.json';
import {WhatIf} from './whatif/WhatIf';
import asteroidEp from '../episodes/asteroid-missed.json';
import asteroidTiming from '../episodes/asteroid-missed.timing.json';
import {Observe} from './observe/Observe';
import pickpocketEp from '../episodes/pickpocket-station.json';
import pickpocketTiming from '../episodes/pickpocket-station.timing.json';
import {Chain} from './chain/Chain';
import chainEp from '../episodes/chain-paint.json';
import chainTiming from '../episodes/chain-paint.timing.json';
import {Karma} from './chain/Karma';
import karmaEp from '../episodes/chain-karma.json';
import karmaTiming from '../episodes/chain-karma.timing.json';
import {Party} from './chain/Party';
import partyEp from '../episodes/chain-party.json';
import partyTiming from '../episodes/chain-party.timing.json';
import {ChainBeach} from './chain/Beach';
import {ChainCircus} from './chain/Circus';
import circusEp from '../episodes/chain-circus.json';
import circusTiming from '../episodes/chain-circus.timing.json';
import {VolcanoCabin} from './upgrade/Volcano';
import {RulesScarecrow, rulesFrames} from './sunny/Rules';
import {RulesScarecrow2, rules2Frames} from './sunny/Rules2';
import rules2Ep from '../episodes/rules-scarecrow-2.json';
import rules2Timing from '../episodes/rules-scarecrow-2.timing.json';
import rulesEp from '../episodes/rules-scarecrow.json';
import rulesTiming from '../episodes/rules-scarecrow.timing.json';
import {FindRounds, REVEAL_END, ROUNDS_END} from './rounds/Rounds';
import volcanoEp from '../episodes/volcano-cabin.json';
import volcanoTiming from '../episodes/volcano-cabin.timing.json';
import {Immunity} from './ladder/Immunity';
import immunityEp from '../episodes/immunity.json';
import immunityTiming from '../episodes/immunity.timing.json';
import {Irredeemable} from './court/Irredeemable';
import {TimeOfDeath} from './court/TimeOfDeath';
import todEp from '../episodes/time-of-death.json';
import todTiming from '../episodes/time-of-death.timing.json';
import irrEp from '../episodes/irredeemable.json';
import irrTiming from '../episodes/irredeemable.timing.json';
import beachEp from '../episodes/chain-beach.json';
import beachTiming from '../episodes/chain-beach.timing.json';
import {ChainPool} from './chain/Pool';
import poolEp from '../episodes/chain-pool.json';
import poolTiming from '../episodes/chain-pool.timing.json';
import {Blood} from './blood/Blood';
import {Jungle} from './jungle/Jungle';
import animalEp from '../episodes/animal-chess.json';
import animalTiming from '../episodes/animal-chess.timing.json';
import {Slime} from './slime/Slime';
import slimeEp from '../episodes/slime-pipes.json';
import slimeTiming from '../episodes/slime-pipes.timing.json';
import {Domino} from './domino/Domino';
import dominoEp from '../episodes/domino-moon.json';
import dominoTiming from '../episodes/domino-moon.timing.json';
import {Trail} from './trail/Trail';
import trailEp from '../episodes/blood-trail.json';
import trailTiming from '../episodes/blood-trail.timing.json';
import {Footprints} from './footprints/Footprints';
import footEp from '../episodes/footprints.json';
import footTiming from '../episodes/footprints.timing.json';
import {PrintSheet} from './prints/PrintSheet';
import {Prints} from './prints/Prints';
import {Liar} from './liar/Liar';
import {Buffering, BufferEpisode, bufferFrames} from './buffer/Buffering';
import bufEp from '../episodes/buffering.json';
import bufTiming from '../episodes/buffering.timing.json';
import bufEsEp from '../episodes/buffering-es.json';
import bufEsTiming from '../episodes/buffering-es.timing.json';
import {RizzMeter, RizzEpisode, rizzFrames} from './rizz/RizzMeter';
import rzEp from '../episodes/rizz-meter.json';
import rzTiming from '../episodes/rizz-meter.timing.json';
import liarEp from '../episodes/liar.json';
import liarTiming from '../episodes/liar.timing.json';
import printEp from '../episodes/fingerprint.json';
import printTiming from '../episodes/fingerprint.timing.json';
import bloodEp from '../episodes/blood-spatter.json';
import bloodTiming from '../episodes/blood-spatter.timing.json';
import {Blood2} from './blood/Blood2';
import blood2Ep from '../episodes/blood-spatter-2.json';
import blood2Timing from '../episodes/blood-spatter-2.timing.json';
import {BloodAge} from './blood/BloodAge';
import bloodAgeEp from '../episodes/blood-age.json';
import bloodAgeTiming from '../episodes/blood-age.timing.json';
import {Horde} from './horde/Horde';
import {totalFrames as hordeFrames, HordeEpisode} from './horde/timeline';
import gorillaEp from '../episodes/gorilla-vs-100-men.json';
import gorillaTiming from '../episodes/gorilla-vs-100-men.timing.json';
import napoleonEp from '../episodes/napoleon-vs-rabbits.json';
import napoleonTiming from '../episodes/napoleon-vs-rabbits.timing.json';
import {Lift} from './lift/Lift';
import balloonsEp from '../episodes/balloons-lift.json';
import balloonsTiming from '../episodes/balloons-lift.timing.json';
import {totalFrames as oddsFrames, OddsEpisode, Timing as OddsTiming} from './odds/timeline';
import pirateEp from '../episodes/pirate-token-odds.json';
import pirateTiming from '../episodes/pirate-token-odds.timing.json';

// Dev-only: Fight art review — every face + key poses.
const FightArtSheet: React.FC = () => (
  <AbsoluteFill style={{background: 'linear-gradient(#7fd3ff, #d9f4ff 70%, #5cc24a 70%)', display: 'flex', flexDirection: 'row',
    flexWrap: 'wrap', alignContent: 'flex-start', padding: 20, gap: 10}}>
    {(['angry', 'hurt', 'smug', 'sad', 'shock', 'happy'] as Face[]).map((f) => (
      <div key={`t${f}`} style={{background: 'rgba(255,255,255,0.2)'}}><FighterBox w={160}><Tulip face={f} arm={f === 'smug' ? 1 : 0} t={0} /></FighterBox></div>
    ))}
    {(['angry', 'hurt', 'smug', 'sad', 'shock', 'happy'] as Face[]).map((f) => (
      <div key={`s${f}`} style={{background: 'rgba(255,255,255,0.2)'}}><FighterBox w={160}><Sunflower face={f} arm={f === 'happy' ? 1 : 0} t={0} glow={f === 'angry' ? 1 : 0} /></FighterBox></div>
    ))}
    <svg width={500} height={400} viewBox="0 0 500 400"><Deer walk={0.2} reach={0} chew={0} /></svg>
    <svg width={500} height={400} viewBox="0 0 500 400" style={{overflow: 'visible'}}><Deer walk={0} reach={1} chew={1} crown={1} /></svg>
    <div style={{background: 'rgba(255,255,255,0.2)'}}><FighterBox w={160}><Tulip face="angry" arm={0} t={0} bite={0.6} droop={0.5} /></FighterBox></div>
    <div style={{background: 'rgba(255,255,255,0.2)'}}><FighterBox w={160}><Sunflower face="sad" arm={0} t={0} tilt={1} droop={0.4} /></FighterBox></div>
  </AbsoluteFill>
);

// Dev-only: Wind Test art review — rest pose + a mid-failure pose of each.
const WindArtSheet: React.FC = () => (
  <AbsoluteFill style={{background: 'linear-gradient(#4fb6f5, #bfe8ff 60%, #5cc24a 60%)', display: 'flex', flexDirection: 'row',
    flexWrap: 'wrap', alignContent: 'flex-start', padding: 30, gap: 20}}>
    {[
      <Dandelion sway={0.2} seedsGone={0} t={0} />, <Dandelion sway={0.8} seedsGone={0.5} t={1} />,
      <Person strain={0.2} t={0} />, <Person strain={1} t={0.3} />,
      <Tree sway={0.3} snap={0} t={0} />, <Tree sway={1} snap={0.25} t={1} />,
      <Car t={0} />, <House roofLift={0} tear={0} />, <House roofLift={0.3} tear={0} />,
      <Tornado grow={1} t={0} />,
    ].map((el, i) => (
      <div key={i} style={{background: 'rgba(255,255,255,0.18)'}}><ArtBox size={320}>{el}</ArtBox></div>
    ))}
  </AbsoluteFill>
);

const SHEET: ArtKey[] = ['human', 'bear', 'greyhound', 'pronghorn', 'cheetah', 'falcon', 'kangaroo', 'pigeon'];

// Dev-only: every pictogram + an LED sample on one still, for art review.
const ArtSheet: React.FC = () => (
  <AbsoluteFill style={{background: '#6a6e76', padding: 40, display: 'flex', flexDirection: 'row', flexWrap: 'wrap', gap: 30, alignContent: 'flex-start'}}>
    {SHEET.map((a) => (
      <div key={a} style={{background: '#8a8e96', padding: 10}}>
        <Pictogram art={a} color="#0d0f14" width={290} stride={0.6} />
      </div>
    ))}
    <div style={{background: '#0b0b0c', padding: 24}}>
      <LedText lines={['WHICH ANIMAL', 'GETS A SPEEDING', 'TICKET?']} charCols={15} charRows={3} pitch={10} color="#ffb21a" />
    </div>
    <div style={{background: '#0b0b0c', padding: 24}}>
      <LedText lines={['70']} charCols={2} charRows={1} pitch={30} color="#ff3b2f" dim="#2a1512" />
    </div>
  </AbsoluteFill>
);

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Poison" component={Poison} durationInFrames={POISON_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Cheese" component={Cheese} durationInFrames={CHEESE_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="ButlerChair" component={ButlerChair} durationInFrames={chairFrames(chairEp, chairTiming)} fps={30} width={1080} height={1920} defaultProps={{episode: chairEp, timing: chairTiming}} />
    <Composition id="JobFight2" component={JobFight2} durationInFrames={jobFight2Frames(jf2Ep, jf2Timing)} fps={30} width={1080} height={1920} defaultProps={{episode: jf2Ep, timing: jf2Timing}} />
    <Composition id="JobFight3" component={JobFight3} durationInFrames={jobFight3Frames(jf3Ep, jf3Timing)} fps={30} width={1080} height={1920} defaultProps={{episode: jf3Ep, timing: jf3Timing}} />
    <Composition id="JobFight4" component={JobFight4} durationInFrames={jobFight4Frames} fps={30} width={1080} height={1920} />
    <Composition id="JobFight4Ep" component={JobFight4Ep} durationInFrames={jobFight4EpFrames(jf4Ep as never, jf4Timing)} fps={30} width={1080} height={1920} defaultProps={{episode: jf4Ep as never, timing: jf4Timing}} />
    <Composition id="BrickTower" component={BrickTower} durationInFrames={brickTowerFrames(itw1Ep as never, itw1Timing)} fps={30} width={1080} height={1920} defaultProps={{episode: itw1Ep as never, timing: itw1Timing}} />
    <Composition id="ShadowDetective" component={ShadowDetective} durationInFrames={shadowDetectiveFrames(itw2Ep as never, itw2Timing)} fps={30} width={1080} height={1920} defaultProps={{episode: itw2Ep as never, timing: itw2Timing}} />
    <Composition id="TownLook" component={TownLook} durationInFrames={TOWN_LOOK_FRAMES} fps={30} width={1080} height={1920} defaultProps={{v: 'after' as const, crane: false}} />
    <Composition id="DarkWindow" component={DarkWindow} durationInFrames={darkWindowFrames(itw3Ep as never, itw3Timing)} fps={30} width={1080} height={1920} defaultProps={{episode: itw3Ep as never, timing: itw3Timing}} />
    <Composition id="AnimeFight" component={AnimeFight} durationInFrames={ANIME_FIGHT_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="AnimeFight2" component={AnimeFight2} durationInFrames={ANIME_FIGHT2_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="JobFight1" component={JobFight1} durationInFrames={jobFight1Frames(jf1Ep, jf1Timing)} fps={30} width={1080} height={1920} defaultProps={{episode: jf1Ep, timing: jf1Timing}} />
    <Composition id="JobFightTest" component={JobFightTest} durationInFrames={JOB_TEST_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="HowManyHits" component={HowManyHits} durationInFrames={hitsFrames(hitsEp, hitsTiming)} fps={30} width={1080} height={1920} defaultProps={{episode: hitsEp, timing: hitsTiming}} />
    <Composition id="CrimeLook" component={CrimeLook} durationInFrames={3} fps={30} width={1080} height={1920} />
    <Composition id="SunnyLook" component={LookTest} durationInFrames={LOOK_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Turkey" component={Turkey} durationInFrames={TURKEY_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="TodThree" component={TodThree} durationInFrames={TOD3_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="CoolTest" component={CoolTest} durationInFrames={COOL_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="ArtSheet" component={ArtSheet} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="FightArtSheet" component={FightArtSheet} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="LiftArtSheet" component={LiftArtSheet} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="HordeArtSheet" component={HordeArtSheet} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="WhatIfArtSheet" component={WhatIfArtSheet} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="StoryArtSheet" component={StoryArtSheet} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="LadderArtSheet" component={LadderArtSheet} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="WindArtSheet" component={WindArtSheet} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition
      id="Fight"
      component={Fight}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: tulipEp as FightEpisode, timing: tulipTiming as FightTiming}}
      durationInFrames={fightFrames(tulipEp as FightEpisode, tulipTiming as FightTiming)}
      calculateMetadata={({props}) => ({durationInFrames: fightFrames(props.episode, props.timing)})}
    />
    <Composition
      id="FightJensen"
      component={Fight}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: jensenEp as FightEpisode, timing: jensenTiming as FightTiming}}
      durationInFrames={fightFrames(jensenEp as FightEpisode, jensenTiming as FightTiming)}
      calculateMetadata={({props}) => ({durationInFrames: fightFrames(props.episode, props.timing)})}
    />
    <Composition
      id="HordeGorilla"
      component={Horde}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: gorillaEp as HordeEpisode, timing: gorillaTiming as FightTiming}}
      durationInFrames={hordeFrames(gorillaEp as HordeEpisode, gorillaTiming as FightTiming)}
      calculateMetadata={({props}) => ({durationInFrames: hordeFrames(props.episode, props.timing)})}
    />
    <Composition
      id="HordeNapoleon"
      component={Horde}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: napoleonEp as HordeEpisode, timing: napoleonTiming as FightTiming}}
      durationInFrames={hordeFrames(napoleonEp as HordeEpisode, napoleonTiming as FightTiming)}
      calculateMetadata={({props}) => ({durationInFrames: hordeFrames(props.episode, props.timing)})}
    />
    <Composition
      id="WhatIfAsteroid"
      component={WhatIf}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: asteroidEp as StoryEpisode, timing: asteroidTiming as FightTiming}}
      durationInFrames={storyFrames(asteroidEp as StoryEpisode, asteroidTiming as FightTiming)}
    />
    <Composition
      id="ObservePickpocket"
      component={Observe}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: pickpocketEp as StoryEpisode, timing: pickpocketTiming as FightTiming}}
      durationInFrames={storyFrames(pickpocketEp as StoryEpisode, pickpocketTiming as FightTiming)}
    />
    <Composition
      id="ChainPaint"
      component={Chain}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: chainEp as StoryEpisode, timing: chainTiming as FightTiming}}
      durationInFrames={storyFrames(chainEp as StoryEpisode, chainTiming as FightTiming)}
    />
    <Composition
      id="ChainParty"
      component={Party}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: partyEp as StoryEpisode, timing: partyTiming as FightTiming}}
      durationInFrames={storyFrames(partyEp as StoryEpisode, partyTiming as FightTiming)}
    />
    <Composition
      id="Irredeemable"
      component={Irredeemable}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: irrEp as StoryEpisode, timing: irrTiming as FightTiming}}
      durationInFrames={storyFrames(irrEp as StoryEpisode, irrTiming as FightTiming)}
    />
    <Composition
      id="TimeOfDeath"
      component={TimeOfDeath}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: todEp as StoryEpisode, timing: todTiming as FightTiming}}
      durationInFrames={storyFrames(todEp as StoryEpisode, todTiming as FightTiming)}
    />
    <Composition
      id="ChainCircus"
      component={ChainCircus}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: circusEp as StoryEpisode, timing: circusTiming as FightTiming}}
      durationInFrames={storyFrames(circusEp as StoryEpisode, circusTiming as FightTiming)}
    />
    <Composition
      id="FindRounds"
      component={FindRounds}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{reveal: false}}
      durationInFrames={Math.ceil(ROUNDS_END * 30)}
    />
    <Composition
      id="FindRoundsReveal"
      component={FindRounds}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{reveal: true}}
      durationInFrames={Math.ceil(REVEAL_END * 30)}
    />
    <Composition
      id="RulesScarecrow"
      component={RulesScarecrow}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: rulesEp as StoryEpisode, timing: rulesTiming as FightTiming}}
      durationInFrames={rulesFrames(rulesEp as StoryEpisode, rulesTiming as FightTiming)}
    />
    <Composition
      id="RulesScarecrow2"
      component={RulesScarecrow2}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: rules2Ep as unknown as StoryEpisode, timing: rules2Timing as FightTiming}}
      durationInFrames={rules2Frames(rules2Ep as unknown as StoryEpisode, rules2Timing as FightTiming)}
    />
    <Composition
      id="VolcanoCabin"
      component={VolcanoCabin}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: volcanoEp as StoryEpisode, timing: volcanoTiming as FightTiming}}
      durationInFrames={storyFrames(volcanoEp as StoryEpisode, volcanoTiming as FightTiming)}
    />
    <Composition
      id="Immunity"
      component={Immunity}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: immunityEp as StoryEpisode, timing: immunityTiming as FightTiming}}
      durationInFrames={storyFrames(immunityEp as StoryEpisode, immunityTiming as FightTiming)}
    />
    <Composition
      id="ChainBeach"
      component={ChainBeach}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: beachEp as StoryEpisode, timing: beachTiming as FightTiming}}
      durationInFrames={storyFrames(beachEp as StoryEpisode, beachTiming as FightTiming)}
    />
    <Composition
      id="ChainPool"
      component={ChainPool}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: poolEp as StoryEpisode, timing: poolTiming as FightTiming}}
      durationInFrames={storyFrames(poolEp as StoryEpisode, poolTiming as FightTiming)}
    />
    <Composition
      id="ChainKarma"
      component={Karma}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: karmaEp as StoryEpisode, timing: karmaTiming as FightTiming}}
      durationInFrames={storyFrames(karmaEp as StoryEpisode, karmaTiming as FightTiming)}
    />
    <Composition id="PrintSheet" component={PrintSheet} fps={30} width={1080} height={1920} durationInFrames={1} />
    <Composition
      id="RizzMeterTikTok"
      component={RizzMeter}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: rzEp as unknown as RizzEpisode, timing: rzTiming as FightTiming, mode: 'tiktok' as const}}
      durationInFrames={rizzFrames(rzEp as unknown as RizzEpisode, rzTiming as FightTiming)}
    />
    <Composition
      id="CargandoTikTok"
      component={Buffering}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: bufEsEp as unknown as BufferEpisode, timing: bufEsTiming as FightTiming, mode: 'tiktok' as const}}
      durationInFrames={bufferFrames(bufEsEp as unknown as BufferEpisode, bufEsTiming as FightTiming)}
    />
    <Composition
      id="BufferingTikTok"
      component={Buffering}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: bufEp as unknown as BufferEpisode, timing: bufTiming as FightTiming, mode: 'tiktok' as const}}
      durationInFrames={bufferFrames(bufEp as unknown as BufferEpisode, bufTiming as FightTiming)}
    />
    <Composition
      id="BufferingDub"
      component={Buffering}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: bufEp as unknown as BufferEpisode, timing: bufTiming as FightTiming, mode: 'dub' as const}}
      durationInFrames={bufferFrames(bufEp as unknown as BufferEpisode, bufTiming as FightTiming)}
    />
    <Composition
      id="BufferingClean"
      component={Buffering}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: bufEp as unknown as BufferEpisode, timing: bufTiming as FightTiming, mode: 'clean' as const}}
      durationInFrames={bufferFrames(bufEp as unknown as BufferEpisode, bufTiming as FightTiming)}
    />
    <Composition
      id="BufferingGuide"
      component={Buffering}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: bufEp as unknown as BufferEpisode, timing: bufTiming as FightTiming, mode: 'guide' as const}}
      durationInFrames={bufferFrames(bufEp as unknown as BufferEpisode, bufTiming as FightTiming)}
    />
    <Composition
      id="SpotLiar"
      component={Liar}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: liarEp as StoryEpisode, timing: liarTiming as FightTiming}}
      durationInFrames={storyFrames(liarEp as StoryEpisode, liarTiming as FightTiming)}
    />
    <Composition
      id="Fingerprint"
      component={Prints}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: printEp as StoryEpisode, timing: printTiming as FightTiming}}
      durationInFrames={storyFrames(printEp as StoryEpisode, printTiming as FightTiming)}
    />
    <Composition
      id="AnimalChess"
      component={Jungle}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: animalEp as unknown as StoryEpisode, timing: animalTiming as FightTiming}}
      durationInFrames={storyFrames(animalEp as unknown as StoryEpisode, animalTiming as FightTiming)}
    />
    <Composition
      id="Footprints"
      component={Footprints}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: footEp as unknown as StoryEpisode, timing: footTiming as FightTiming}}
      durationInFrames={storyFrames(footEp as unknown as StoryEpisode, footTiming as FightTiming)}
    />
    <Composition
      id="SlimePipes"
      component={Slime}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: slimeEp as unknown as StoryEpisode, timing: slimeTiming as FightTiming}}
      durationInFrames={storyFrames(slimeEp as unknown as StoryEpisode, slimeTiming as FightTiming)}
    />
    <Composition
      id="DominoMoon"
      component={Domino}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: dominoEp as unknown as StoryEpisode, timing: dominoTiming as FightTiming}}
      durationInFrames={storyFrames(dominoEp as unknown as StoryEpisode, dominoTiming as FightTiming)}
    />
    <Composition
      id="BloodTrail"
      component={Trail}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: trailEp as unknown as StoryEpisode, timing: trailTiming as FightTiming}}
      durationInFrames={storyFrames(trailEp as unknown as StoryEpisode, trailTiming as FightTiming)}
    />
    <Composition
      id="BloodSpatter"
      component={Blood}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: bloodEp as StoryEpisode, timing: bloodTiming as FightTiming}}
      durationInFrames={storyFrames(bloodEp as StoryEpisode, bloodTiming as FightTiming)}
    />
    <Composition
      id="BloodSpatter2"
      component={Blood2}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: blood2Ep as StoryEpisode, timing: blood2Timing as FightTiming}}
      durationInFrames={storyFrames(blood2Ep as StoryEpisode, blood2Timing as FightTiming)}
    />
    <Composition
      id="BloodAge"
      component={BloodAge}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: bloodAgeEp as StoryEpisode, timing: bloodAgeTiming as FightTiming}}
      durationInFrames={storyFrames(bloodAgeEp as StoryEpisode, bloodAgeTiming as FightTiming)}
    />
    <Composition
      id="StoryWojtek"
      component={Story}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: wojtekEp as StoryEpisode, timing: wojtekTiming as FightTiming}}
      durationInFrames={storyFrames(wojtekEp as StoryEpisode, wojtekTiming as FightTiming)}
    />
    <Composition
      id="LiftBalloons"
      component={Lift}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: balloonsEp as OddsEpisode, timing: balloonsTiming as OddsTiming}}
      durationInFrames={oddsFrames(balloonsEp as OddsEpisode, balloonsTiming as OddsTiming)}
      calculateMetadata={({props}) => ({durationInFrames: oddsFrames(props.episode, props.timing)})}
    />
    <Composition
      id="OddsPirate"
      component={Odds}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: pirateEp as OddsEpisode, timing: pirateTiming as OddsTiming}}
      durationInFrames={oddsFrames(pirateEp as OddsEpisode, pirateTiming as OddsTiming)}
      calculateMetadata={({props}) => ({durationInFrames: oddsFrames(props.episode, props.timing)})}
    />
    <Composition
      id="WindTest"
      component={WindTest}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: windEp as WindEpisode, timing: windTiming as Timing}}
      durationInFrames={windFrames(windEp as WindEpisode, windTiming as Timing)}
      calculateMetadata={({props}) => ({durationInFrames: windFrames(props.episode, props.timing)})}
    />
    <Composition
      id="SpeedTrap"
      component={SpeedTrap}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{episode: animals as Episode}}
      durationInFrames={totalFrames(animals as Episode)}
      calculateMetadata={({props}) => ({durationInFrames: totalFrames(props.episode)})}
    />
  </>
);
