import test from "node:test";import assert from "node:assert/strict";import {projectile,pendulum,orbit,rotate3D,project3D,CUBE_VERTICES,CUBE_EDGES} from "../public/simulations-core.js";
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+" != "+b);
test("projectile range and flight time, clamped at ground",()=>{const s=projectile(20,45,0,10);near(s.range,40);near(s.height,10);const end=projectile(20,45,100,10);near(end.x,40);near(end.y,0);});
test("complementary launch angles share range",()=>near(projectile(20,30,0).range,projectile(20,60,0).range));
test("pendulum period and quarter-cycle",()=>{const p=pendulum(2,12,0);near(p.period,2*Math.PI*Math.sqrt(2/9.81));near(pendulum(2,12,p.period/4).theta,0);});
test("Kepler period and circular radius",()=>{const p=orbit(4,2);near(p.period,8);near(Math.hypot(p.x,p.y),4);near(p.x,0);near(p.y,4);});
test("3D rotation preserves cube edges and vertex norm",()=>{for(const [a,b] of CUBE_EDGES){const v=rotate3D(CUBE_VERTICES[a],37,63),w=rotate3D(CUBE_VERTICES[b],37,63);near(Math.hypot(...v.map((n,i)=>n-w[i])),2);}near(Math.hypot(...rotate3D([1,1,1],25,-45)),Math.sqrt(3));assert.notDeepEqual(project3D([1,1,1],0,0),project3D([1,1,1],45,60));});
