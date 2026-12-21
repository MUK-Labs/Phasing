import {test} from 'node:test'
import assert from 'node:assert/strict'
import {TapeClock, offset, mod, clipNotes, eventsBetween, bounds} from '../src/loop.js'

function near(actual, expected) {
  assert.ok(Math.abs(actual-expected)<1e-8, `${actual} ≠ ${expected}`)
}

test('simultaneous start, change while running, hold, pause and rewind',()=>{
  const clock=new TapeClock()
  clock.play(2)
  assert.deepEqual(clock.times(1),[0,0])
  clock.speed(1.02,1)
  near(clock.times(12)[1],10.2)
  clock.speed(1,12)
  near(offset(clock.times(15),2),.2)
  clock.pause(15)
  clock.speed(.99,17)
  near(offset(clock.times(20),2),.2)
  clock.play(20)
  near(offset(clock.times(40),2),0)
  clock.rewind()
  assert.deepEqual(clock.times(42),[0,0])
})
test('phase wraps in either direction',()=>{
  near(offset([0,2.38],2.4),-.02)
  near(offset([13.5,8.8],2.4),.1)
  near(mod(-.001,2),1.999)
})
test('selection constraints protect short loops and ends',()=>{
  assert.deepEqual(bounds({duration:3},0,7,'end'),[0,3])
  near(bounds({duration:3},2.999,3,'start')[0],2.92)
  near(bounds({duration:2},1.6,.1,'end')[1],1.68)
})
test('sustained notes are clipped to both edges of the loop',()=>{
  assert.deepEqual(clipNotes([{start:0,end:1},{start:.4,end:3},{start:2,end:4}],1,2),[{start:0,end:1}])
})
test('consecutive windows emit each onset once, including laps and chords',()=>{
  const notes=[{start:0},{start:0},{start:.5}]
  const windows=[[0,.5],[.5,.9],[.9,1.3],[1.3,2.5]]
  assert.deepEqual(windows.flatMap(([a,b])=>eventsBetween(notes,1,a,b).map(e=>e.time)),[0,0,.5,1,1,1.5,2,2])
})
