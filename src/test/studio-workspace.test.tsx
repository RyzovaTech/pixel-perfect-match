import { StrictMode } from 'react';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,describe,expect,it} from 'vitest';
import {StudioProvider,useStudio} from '@/lib/studio/store';
import {Workspace} from '@/components/studio/workspace';
const KEY='ryzova-studio-drafts-v1';
beforeEach(()=>localStorage.clear());
afterEach(()=>cleanup());
function mount(){return render(<StrictMode><StudioProvider><Workspace/></StudioProvider></StrictMode>);}
describe('Studio workspace',()=>{
 it('synchronizes idea and brief in both directions and persists only one draft',async()=>{
  const app=mount();
  const idea=await screen.findByLabelText('Describe your idea');
  fireEvent.change(idea,{target:{value:'Build a computer shop website'}});
  expect(screen.queryByLabelText('Project description')).not.toBeInTheDocument();
  expect(screen.queryByText('Estimated project total')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Continue to project brief'}));
  expect(screen.getByLabelText('Project description')).toHaveValue('Build a computer shop website');
  fireEvent.change(screen.getByLabelText('Project description'),{target:{value:'Build a catalogue'}});
  fireEvent.click(screen.getByRole('button',{name:'Back to idea'}));
  expect(screen.getByLabelText('Describe your idea')).toHaveValue('Build a catalogue');
  await waitFor(()=>{const drafts=JSON.parse(localStorage.getItem(KEY)??'[]');expect(drafts).toHaveLength(1);expect(drafts[0].brief.description).toBe('Build a catalogue');});
  app.unmount();mount();
  await waitFor(()=>expect(screen.getByLabelText('Describe your idea')).toHaveValue('Build a catalogue'));
 });
 it('changes fields according to service category',async()=>{
  mount();await screen.findByLabelText('Describe your idea');
  fireEvent.click(screen.getByRole('button',{name:/solve a problem/i}));
  fireEvent.change(screen.getByLabelText('Describe your idea'),{target:{value:'Repair the broken menu'}});
  fireEvent.click(screen.getByRole('button',{name:'Continue to project brief'}));
  expect(screen.getByLabelText('Existing website or repository')).toBeInTheDocument();
  expect(screen.getByLabelText('Expected behavior')).toBeInTheDocument();
  expect(screen.queryByLabelText('Number of pages')).not.toBeInTheDocument();
 });
});
function ApprovalHarness(){const s=useStudio();return <><output aria-label="approval state">{s.current.status}:{s.current.brief.description}</output><button onClick={()=>s.updateBrief({name:'Shop',description:'A catalogue',objective:'Sell',audience:'Buyers'})}>Fill</button><button onClick={()=>s.approve()}>Approve</button><button onClick={()=>s.updateBrief({description:'Tampered'})}>Modify</button><button onClick={()=>s.changeService('solve')}>Switch service</button></>}
it('keeps an approved local scope locked',async()=>{render(<StudioProvider><ApprovalHarness/></StudioProvider>);await waitFor(()=>expect(localStorage.getItem(KEY)).not.toBeNull());fireEvent.click(screen.getByText('Fill'));fireEvent.click(screen.getByText('Approve'));fireEvent.click(screen.getByText('Modify'));fireEvent.click(screen.getByText('Switch service'));expect(screen.getByLabelText('approval state')).toHaveTextContent('awaiting-payment:A catalogue');});

function ClearHarness(){const s=useStudio();return <><output aria-label="project count">{s.projects.length}</output><button onClick={()=>s.updateBrief({description:'Local only'})}>Create draft</button><button onClick={()=>s.clearLocalWorkspace()}>Erase local workspace</button></>}
it('clears all local project records',async()=>{render(<StudioProvider><ClearHarness/></StudioProvider>);await waitFor(()=>expect(localStorage.getItem(KEY)).not.toBeNull());fireEvent.click(screen.getByText('Create draft'));expect(screen.getByLabelText('project count')).toHaveTextContent('1');fireEvent.click(screen.getByText('Erase local workspace'));expect(screen.getByLabelText('project count')).toHaveTextContent('0');await waitFor(()=>expect(JSON.parse(localStorage.getItem(KEY)??'[]')).toEqual([]));});

it('opens and closes the optional synchronized brief without leaving the idea view',async()=>{mount();const idea=await screen.findByLabelText('Describe your idea');fireEvent.change(idea,{target:{value:'Build a shop'}});fireEvent.click(screen.getByRole('button',{name:'Open project brief panel'}));expect(screen.getByLabelText('Project description')).toHaveValue('Build a shop');fireEvent.change(screen.getByLabelText('Project description'),{target:{value:'Build a catalogue'}});expect(idea).toHaveValue('Build a catalogue');fireEvent.click(screen.getByRole('button',{name:'Close brief'}));expect(screen.queryByLabelText('Project description')).not.toBeInTheDocument();expect(screen.getByLabelText('Describe your idea')).toHaveValue('Build a catalogue');expect(screen.getByLabelText('Completed project stages')).toHaveAttribute('value','0');fireEvent.click(screen.getByRole('button',{name:'Continue to project brief'}));expect(screen.getByLabelText('Completed project stages')).toHaveAttribute('value','1');});
