import {describe,it,expect} from 'vitest';
import {estimate,paymentTerms} from '@/lib/studio/pricing';
import {completeness,missingFields,isHttpUrl} from '@/lib/studio/brief';
import {emptyProject,type Brief} from '@/lib/studio/types';
const brief=(patch:Partial<Brief>={}):Brief=>({...emptyProject().brief,name:'Shop',description:'Build a shop website',objective:'Show products',audience:'Customers',...patch});
describe('Studio deterministic quotes',()=>{
 it('requires full payment through $30',()=>{expect(paymentTerms(30)).toEqual({upfront:30,balance:0});expect(paymentTerms(25)).toEqual({upfront:25,balance:0});});
 it('splits larger quotes in integer cents',()=>{expect(paymentTerms(31)).toEqual({upfront:15.5,balance:15.5});expect(paymentTerms(30.01)).toEqual({upfront:15.01,balance:15});});
 it('rejects invalid totals',()=>{expect(()=>paymentTerms(-1)).toThrow();expect(()=>paymentTerms(NaN)).toThrow();});
 it('prices pages and features only once',()=>{expect(estimate(brief({pages:4,features:['Contact form','Contact form']}))).toMatchObject({reviewRequired:false,total:155,upfront:77.5,balance:77.5});});
 it('requires manual review for invalid or unsupported scope',()=>{for(const patch of [{category:'saas'},{category:'missing'},{pages:0},{pages:2.5},{pages:21},{features:['Payment integration']}])expect(estimate(brief(patch)).reviewRequired).toBe(true);});
});
describe('Studio brief validation',()=>{
 it('only marks valid required fields complete',()=>{expect(completeness(emptyProject().brief)).toBeLessThan(100);expect(missingFields(brief())).toEqual([]);expect(completeness(brief())).toBe(100);});
 it('requires valid URLs without embedded credentials',()=>{expect(isHttpUrl('https://example.com')).toBe(true);expect(isHttpUrl('javascript:alert(1)')).toBe(false);expect(isHttpUrl('https://user:pass@example.com')).toBe(false);expect(missingFields(brief({references:'not a URL'}))).toContain('Valid reference website links');});
 it('validates repair requirements separately',()=>{const repair=brief({category:'repair-0',repository:'invalid',expected:'Works',actual:'Error',reproduction:'Open page'});expect(missingFields(repair)).toContain('Valid existing website or repository link');expect(completeness({...repair,repository:'https://example.com'})).toBe(100);});
});
