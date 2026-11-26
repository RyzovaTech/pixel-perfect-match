import {describe,it,expect} from 'vitest';
import {assessLegacyScope,legacyOfferId} from '@/lib/studio/legacy-contract';
import {CATALOGUE} from '@/lib/studio/catalogue';
import {emptyProject} from '@/lib/studio/types';
const base={...emptyProject().brief,name:'Example shop',description:'Build a simple shop website',objective:'Explain services',audience:'Local customers'};
describe('Legacy pilot compatibility',()=>{
 it('maps each Studio category explicitly',()=>{for(const c of CATALOGUE)expect(legacyOfferId(c.id)).not.toBeNull();expect(legacyOfferId('toString')).toBeNull();});
 it('maps starter website without approving payment',()=>{expect(assessLegacyScope(base)).toMatchObject({kind:'static-candidate',offerId:'website'});});
 it('does not classify apps or repairs as automated static builds',()=>{expect(assessLegacyScope({...base,category:'web-app'}).kind).toBe('manual-review');});
 it('rejects unsupported page counts, features and custom scope',()=>{for(const patch of [{pages:4},{features:['Contact form']},{requiredPages:'Home, Checkout, Account'},{technical:'Database'},{instructions:'Add a live chat widget'}])expect(assessLegacyScope({...base,...patch}).kind).toBe('manual-review');});
 it('handles incomplete briefs',()=>{expect(assessLegacyScope(emptyProject().brief).kind).toBe('incomplete');});
});
