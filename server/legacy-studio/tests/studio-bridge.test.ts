import {describe,it,expect} from 'bun:test';
import {prepareLegacyBuild} from '../bridge';
import {emptyProject} from '../../../src/lib/studio/types';
const brief={...emptyProject().brief,name:'Example site',description:'Build a simple website for a shop',objective:'Present services',audience:'Visitors'};
describe('New brief to legacy engine contract',()=>{
 it('maps data without executing AI',()=>{expect(prepareLegacyBuild(brief)).toMatchObject({offerId:'website',projectName:'Example site',audience:'Visitors'});});
 it('fails closed for unsupported functionality',()=>{expect(()=>prepareLegacyBuild({...brief,features:['Contact form']})).toThrow();});
 it('preserves engine credential rejection',()=>{expect(()=>prepareLegacyBuild({...brief,description:'Build a site password=secret-example'})).toThrow();});
});
