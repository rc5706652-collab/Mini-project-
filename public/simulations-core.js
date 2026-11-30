// Pure mathematical models. All inputs use the documented SI units.
export const G=9.81;
const rad=d=>d*Math.PI/180;
export function projectile(speed,angle,t,g=G){const vx=speed*Math.cos(rad(angle)),vy=speed*Math.sin(rad(angle)),duration=2*vy/g,elapsed=Math.max(0,Math.min(t,duration));return {x:vx*elapsed,y:Math.max(0,vy*elapsed-g*elapsed*elapsed/2),vx,vy:vy-g*elapsed,duration,range:vx*duration,height:vy*vy/(2*g)};}
export function pendulum(length,amplitude,t,g=G){const omega=Math.sqrt(g/length),theta=rad(amplitude)*Math.cos(omega*t);return {theta,x:length*Math.sin(theta),y:length*Math.cos(theta),period:2*Math.PI/omega};}
export function orbit(radius,t){const period=Math.pow(radius,1.5),theta=2*Math.PI*t/period;return {x:radius*Math.cos(theta),y:radius*Math.sin(theta),z:0,period};}
export function rotate3D([x,y,z],yaw,pitch){const a=rad(yaw),b=rad(pitch),u=x*Math.cos(a)-y*Math.sin(a),v=x*Math.sin(a)+y*Math.cos(a);return [u,v*Math.cos(b)-z*Math.sin(b),v*Math.sin(b)+z*Math.cos(b)];}
export function project3D(point,yaw,pitch,scale=1,cx=260,cy=160){const [x,y,z]=rotate3D(point,yaw,pitch);return {x:cx+x*scale,y:cy-z*scale,depth:y};}
export const CUBE_VERTICES=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]];
export const CUBE_EDGES=[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
