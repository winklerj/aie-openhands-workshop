import { DBOS } from "@dbos-inc/dbos-sdk";

export const stepsEvent = "steps_event";

function sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// Here is the code for a durable workflow with three steps.
// DBOS workflows are resilient to any failure--if your program is crashed,
// interrupted, or restarted while running this workflow, the workflow
// automatically resumes from the last completed step.

// One interesting implementation detail: we use setEvent to publish the workflow's
// status to the frontend after each step completes, so you can observe what your workflow
// is doing in real time.

async function stepOne() {
    await sleep(5000);
    console.log("Completed step 1!");
}

async function stepTwo() {
    await sleep(5000);
    console.log("Completed step 2!");
}

async function stepThree() {
    await sleep(5000);
    console.log("Completed step 3!");
}

async function exampleWorkflow() {
    await DBOS.runStep(stepOne);
    await DBOS.setEvent(stepsEvent, 1);
    await DBOS.runStep(stepTwo);
    await DBOS.setEvent(stepsEvent, 2);
    await DBOS.runStep(stepThree);
    await DBOS.setEvent(stepsEvent, 3);
}

const registeredWorkflow = DBOS.registerWorkflow(exampleWorkflow);

export default registeredWorkflow;