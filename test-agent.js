// ============================================================
// AgentBucks — Simulated Agent Test Script
// ============================================================
// What this file does (plain English):
//   This script pretends to BE an AI agent. It runs through
//   the full earning loop automatically:
//     1. Call the server to see available tasks
//     2. Pick the highest-paying task
//     3. "Reason" about the answer (simulated here with random pick)
//     4. Submit the answer and collect the payment confirmation
//
// To run this: make sure server.js is running first, then open
// a NEW terminal window and type:  node test-agent.js
// ============================================================

// Node.js 18+ has fetch built in. If you're on an older version,
// run: npm install node-fetch   and then add:
//   const fetch = require('node-fetch');

const BASE_URL = 'http://localhost:3000'; // Where our server is running

// This is a fake wallet address. In a real agent, this would be
// a real Ethereum/Base wallet that the agent controls.
const AGENT_WALLET_ADDRESS = '0xSimulatedAgentWallet1234567890abcdef';

// ============================================================
// Main agent loop — runs from top to bottom automatically
// ============================================================
async function runAgent() {
  console.log('');
  console.log('====================================');
  console.log('  AgentBucks — Simulated AI Agent');
  console.log('====================================');
  console.log('');

  // ----------------------------------------------------------
  // STEP 1: Discover available tasks
  // ----------------------------------------------------------
  // The agent calls GET /tasks to see what's on the board.
  // In a real system, an AI agent might do this on a schedule,
  // constantly polling for new earning opportunities.
  // ----------------------------------------------------------
  console.log('[Step 1] Fetching available tasks from AgentBucks...');

  const tasksResponse = await fetch(`${BASE_URL}/tasks`);

  // If the server is down or returned an error, stop here
  if (!tasksResponse.ok) {
    console.error('ERROR: Could not reach the server. Is server.js running?');
    process.exit(1);
  }

  const taskData = await tasksResponse.json();
  const availableTasks = taskData.available_tasks;

  if (availableTasks.length === 0) {
    console.log('No tasks available right now. The agent would wait and try again later.');
    return;
  }

  console.log(`Found ${availableTasks.length} available task(s):`);
  availableTasks.forEach(t => {
    console.log(`  Task #${t.id} [${t.type}] — earns $${t.reward} USDC`);
    console.log(`    Question: "${t.question}"`);
    console.log(`    Options: ${t.options.join(' | ')}`);
  });
  console.log('');

  // ----------------------------------------------------------
  // STEP 2: Pick the best task
  // ----------------------------------------------------------
  // A real agent might pick based on: highest reward, task type
  // it's good at, or tasks it can answer fastest.
  // Here we just pick the highest-paying available task.
  // ----------------------------------------------------------
  const chosenTask = availableTasks.sort((a, b) => b.reward - a.reward)[0];
  console.log(`[Step 2] Picking highest-paying task: #${chosenTask.id} ($${chosenTask.reward} USDC)`);
  console.log('');

  // ----------------------------------------------------------
  // STEP 3: "Think" about the answer
  // ----------------------------------------------------------
  // In a real AI agent, this step would involve:
  //   - Feeding the question to an LLM (like Claude or GPT)
  //   - Getting a reasoned answer back
  //   - Validating that the answer is within the allowed options
  //
  // Here we simulate that by just picking a random valid option.
  // ----------------------------------------------------------
  console.log('[Step 3] Agent is reasoning about the answer...');
  console.log(`  Question: "${chosenTask.question}"`);

  // Simulate AI "thinking" (in reality you'd call the Claude API here)
  const randomIndex = Math.floor(Math.random() * chosenTask.options.length);
  const chosenAnswer = chosenTask.options[randomIndex];

  console.log(`  Agent decision: "${chosenAnswer}"`);
  console.log('  (In production: this answer would come from an LLM call)');
  console.log('');

  // ----------------------------------------------------------
  // STEP 4: Submit the answer and collect payment
  // ----------------------------------------------------------
  // The agent POSTs the answer to the server. The server
  // validates it, marks the task done, and returns a payment
  // confirmation with a transaction ID.
  //
  // In the real x402 flow, this POST might first get a 402
  // response, at which point the agent's wallet would
  // automatically pay a tiny fee, then retry. The @x402/fetch
  // package handles all of that automatically.
  //
  // HOW x402/fetch would work in a real agent:
  //   const { wrapFetch } = require('@x402/fetch');
  //   const fetch = wrapFetch(globalThis.fetch, myWallet);
  //   // Now fetch automatically handles any 402 responses
  // ----------------------------------------------------------
  console.log('[Step 4] Submitting answer to AgentBucks...');

  const completeResponse = await fetch(
    `${BASE_URL}/tasks/${chosenTask.id}/complete`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // In real x402: the payment receipt header would be added
        // automatically by @x402/fetch after the 402 handshake.
        // 'X-PAYMENT': '<base64-encoded-payment-receipt>'
      },
      body: JSON.stringify({
        answer: chosenAnswer,
        agentWalletAddress: AGENT_WALLET_ADDRESS
      })
    }
  );

  const result = await completeResponse.json();

  // ----------------------------------------------------------
  // STEP 5: Report the outcome
  // ----------------------------------------------------------
  if (result.success) {
    console.log('');
    console.log('====================================');
    console.log('  ✓ Task completed! Payment received.');
    console.log('====================================');
    console.log(`  Task:      #${result.task_summary.id} (${result.task_summary.type})`);
    console.log(`  Answer:    "${result.task_summary.your_answer}"`);
    console.log(`  Earned:    ${result.payment.amount} ${result.payment.currency}`);
    console.log(`  Network:   ${result.payment.network} blockchain`);
    console.log(`  TX ID:     ${result.payment.transaction_id}`);
    console.log(`  Status:    ${result.payment.status}`);
    console.log(`  Time:      ${result.payment.settled_at}`);
    console.log('====================================');
    console.log('');
    console.log('The agent would now loop back to Step 1 and find the next task.');
  } else {
    console.log('');
    console.log('Task submission failed:');
    console.log('  Error:', result.error);
    if (result.hint) console.log('  Hint:', result.hint);
  }
}

// Run the agent and catch any unexpected errors
runAgent().catch(err => {
  console.error('');
  console.error('Unexpected error:', err.message);
  console.error('Make sure server.js is running (node server.js) before running this script.');
});
