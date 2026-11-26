import {describe,it,expect} from 'vitest';
import {completedIntakeStages} from '@/lib/studio/progress';
import {emptyProject} from '@/lib/studio/types';
import {estimate} from '@/lib/studio/pricing';
import {githubReference} from '@/lib/studio/github-reference';
describe('Honest intake completion',()=>{
 it('does not mark a new draft complete',()=>expect(completedIntakeStages(emptyProject())).toEqual([]));
 it('checks only real local completion, never demo settlement',()=>{
  const p=emptyProject();p.submitted=true;p.brief.description='Build a shop';expect(completedIntakeStages(p)).toEqual(['idea']);
  Object.assign(p.brief,{name:'Shop',objective:'Present products',audience:'Customers'});
  expect(completedIntakeStages(p)).toEqual(['idea','brief']);
  p.approved={brief:structuredClone(p.brief),quote:estimate(p.brief),approvedAt:new Date().toISOString()};p.status='demo-payment-recorded';
  expect(completedIntakeStages(p)).toEqual(['idea','brief','pricing']);
 });
 it('rejects incomplete repair briefs',()=>{const p=emptyProject();p.brief.category='repair-0';expect(completedIntakeStages(p)).toEqual([]);});
});
describe('GitHub references are not credentials',()=>{
 it('normalizes repository references',()=>expect(githubReference('https://github.com/Owner/repo.git')).toBe('https://github.com/Owner/repo'));
 it('rejects credentials, query parameters, other hosts and file links',()=>{for(const s of ['https://user:secret@github.com/a/b','https://github.com/a/b?token=x','https://github.com.evil/a/b','https://github.com/a/b/blob/main/a','http://github.com/a/b'])expect(githubReference(s)).toBeNull();});
});
