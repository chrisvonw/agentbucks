// ============================================================
// AgentBucks — Proof of Concept Server
// ============================================================
// What this file does (plain English):
//   This is the "task board". AI agents visit this server to
//   see what tasks are available, pick one, submit an answer,
//   and get paid automatically. Think of it like a vending
//   machine: put in a good answer, money comes out.
//
// Payment protocol: x402 (https://x402.org)
//   x402 is a standard way for AI agents to pay and get paid
//   over the internet with no account, no signup, no invoices.
//   It works by adding a special "payment receipt" to normal
//   web requests. Coinbase backs it; payments settle in USDC
//   (a dollar-pegged cryptocurrency) on the Base blockchain.
//
//   In this PoC, payments are SIMULATED — we generate a fake
//   transaction ID so you can see the full flow without needing
//   a real wallet. The "HOW TO GO LIVE" comments below show
//   exactly what you'd swap out for real money movement.
// ============================================================

const express = require('express'); // Express is the web server framework
const app = express();

// This tells Express to automatically parse JSON request bodies.
// When an agent POSTs data to us, it arrives as plain text;
// this line converts it to a JavaScript object we can work with.
app.use(express.json());

// ============================================================
// THE TASK LIST
// ============================================================
// This is our in-memory "database" of tasks. In a real product,
// this would be stored in an actual database like PostgreSQL.
//
// Each task has:
//   id      — unique identifier so agents can reference it
//   type    — what kind of task this is (survey, validation, etc.)
//   question — what we're asking the agent to do
//   options — the allowed answers (keeps things simple + verifiable)
//   reward  — how many USDC cents the agent earns for completing it
//   status  — 'available' means it can be claimed; 'completed' means done
// ============================================================
const tasks = [
  {
    id: 1,
    type: 'survey',
    question: 'A new snack brand is choosing between two names. Which sounds more appealing: "Crunchly" or "Snacko"?',
    options: ['Crunchly', 'Snacko'],
    reward: 0.01, // 1 cent in USDC
    status: 'available'
  },
  {
    id: 2,
    type: 'data_validation',
    question: 'Review this user record and decide if it looks valid or fraudulent: { name: "John Smith", email: "j.smith@gmail.com", age: 34, country: "US" }',
    options: ['valid', 'fraudulent'],
    reward: 0.02, // 2 cents in USDC
    status: 'available'
  },
  {
    id: 3,
    type: 'preference',
    question: 'For a B2B SaaS dashboard aimed at finance teams, which color scheme feels more professional: "dark mode" or "light mode"?',
    options: ['dark mode', 'light mode'],
    reward: 0.005, // half a cent in USDC
    status: 'available'
  },
  {
    id: 4,
    type: 'content_label',
    question: 'Classify this product review sentiment: "Battery life is terrible, app crashes constantly, total waste of money."',
    options: ['positive', 'negative', 'neutral'],
    reward: 0.015, // 1.5 cents in USDC
    status: 'available'
  }
];

// ============================================================
// ENDPOINT 1: GET /tasks
// ============================================================
// What this does: An agent calls this URL to see what tasks
// are currently available and how much each one pays.
//
// Example request:  GET http://localhost:3000/tasks
// Example response: A JSON list of tasks with their details
//
// x402 note: This endpoint is intentionally free. Agents need
// to see the menu before paying. In a production system, you
// might charge a tiny fee here to prevent bots from scraping
// your task list — that's where x402 middleware would go.
// ============================================================
app.get('/tasks', (req, res) => {
  // Filter to only show tasks that haven't been completed yet
  const availableTasks = tasks.filter(task => task.status === 'available');

  // Send the task list back to the agent as JSON
  res.json({
    platform: 'AgentBucks PoC',
    description: 'Complete a task, earn USDC micropayments automatically.',
    payment_protocol: 'x402 (https://x402.org)',
    available_tasks: availableTasks,
    instructions: 'Pick a task, then POST to /tasks/:id/complete with your answer and wallet address.'
  });
});

// ============================================================
// ENDPOINT 2: POST /tasks/:id/complete
// ============================================================
// What this does: The agent submits its answer here.
// We check if the answer is valid, mark the task done,
// and return a payment confirmation.
//
// Example request:
//   POST http://localhost:3000/tasks/1/complete
//   Body: { "answer": "Crunchly", "agentWalletAddress": "0xABC123..." }
//
// Example response:
//   { success: true, payment: { amount: 0.01, currency: "USDC", ... } }
//
// ---- HOW x402 FITS IN HERE (production version) ----
// In the real x402 flow, this endpoint would work differently:
//
//   Step 1: Agent calls this endpoint (first time, no payment header)
//   Step 2: Our server responds with HTTP 402 "Payment Required"
//           and includes details: how much, which wallet, which network
//   Step 3: The agent's x402-compatible wallet automatically sends
//           a USDC micropayment on the Base blockchain
//   Step 4: Agent retries the request with a payment receipt in the header
//   Step 5: Our server verifies the receipt using @x402/express middleware
//   Step 6: We return the "task accepted + your earnings receipt"
//
// Right now we skip steps 1-5 and simulate step 6 directly.
// To go live, install @x402/express and wrap this route like this:
//
//   const { paymentMiddleware } = require('@x402/express');
//   app.use('/tasks/:id/complete', paymentMiddleware({
//     amount: '0.001',         // tiny platform fee in USDC (anti-spam)
//     currency: 'USDC',
//     network: 'base',
//     address: process.env.PLATFORM_WALLET_ADDRESS
//   }));
// ============================================================
app.post('/tasks/:id/complete', (req, res) => {
  // Pull the task ID out of the URL (e.g., /tasks/2/complete → id = 2)
  const taskId = parseInt(req.params.id);

  // Pull the agent's submitted answer and wallet address from the request body
  const { answer, agentWalletAddress } = req.body;

  // --- VALIDATION: Does this task exist? ---
  const task = tasks.find(t => t.id === taskId);
  if (!task) {
    return res.status(404).json({
      error: 'Task not found.',
      hint: 'Call GET /tasks to see valid task IDs.'
    });
  }

  // --- VALIDATION: Is the task still available? ---
  if (task.status !== 'available') {
    return res.status(409).json({
      error: 'This task has already been completed and is no longer available.',
      hint: 'Call GET /tasks to find an available task.'
    });
  }

  // --- VALIDATION: Did the agent provide a wallet address? ---
  // We need somewhere to send the payment! In production this would
  // be a real Ethereum/Base wallet address (starts with 0x...).
  if (!agentWalletAddress) {
    return res.status(400).json({
      error: 'Missing agentWalletAddress.',
      hint: 'Include your wallet address in the request body so we know where to send payment.'
    });
  }

  // --- VALIDATION: Is the answer one of the allowed options? ---
  // We only accept predefined options so results are easy to analyze.
  if (!task.options.includes(answer)) {
    return res.status(400).json({
      error: `"${answer}" is not a valid answer for this task.`,
      valid_options: task.options,
      hint: 'Your answer must exactly match one of the valid options.'
    });
  }

  // --- ALL CHECKS PASSED: Mark the task as completed ---
  // This prevents two agents from claiming the same task.
  // In production, you'd do this atomically in a database.
  task.status = 'completed';
  task.completedBy = agentWalletAddress;
  task.completedAt = new Date().toISOString();
  task.submittedAnswer = answer;

  // ---- SIMULATED PAYMENT ----
  // In production, this block would use the Coinbase SDK to
  // actually send USDC to the agent's wallet on the Base blockchain:
  //
  //   const { Coinbase, Wallet } = require('@coinbase/coinbase-sdk');
  //   const wallet = await Wallet.fetch(process.env.PLATFORM_WALLET_ID);
  //   const transfer = await wallet.createTransfer({
  //     amount: task.reward,
  //     assetId: Coinbase.assets.Usdc,
  //     destination: agentWalletAddress,
  //     network: 'base-mainnet'
  //   });
  //   await transfer.wait(); // wait for blockchain confirmation
  //   const txHash = transfer.getTransactionHash();
  //
  // For now, we generate a realistic-looking fake transaction ID:
  const simulatedPayment = {
    transaction_id: `sim_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    amount: task.reward,
    currency: 'USDC',
    network: 'base',         // Base is the Coinbase-backed L2 blockchain
    recipient: agentWalletAddress,
    status: 'confirmed',     // in real life: 'pending' → 'confirmed'
    block_explorer: `https://basescan.org/tx/SIMULATED_TX_ID`,
    settled_at: new Date().toISOString()
  };

  // --- RETURN SUCCESS RESPONSE ---
  res.status(200).json({
    success: true,
    message: `Task #${taskId} completed. Payment of ${task.reward} USDC is on its way!`,
    task_summary: {
      id: task.id,
      type: task.type,
      your_answer: answer
    },
    payment: simulatedPayment
  });
});

// ============================================================
// CATCH-ALL: Handle unknown routes
// ============================================================
app.use((req, res) => {
  res.status(404).json({
    error: 'Unknown endpoint.',
    available_endpoints: [
      'GET  /tasks              — see all available tasks',
      'POST /tasks/:id/complete — submit an answer and receive payment'
    ]
  });
});

// ============================================================
// START THE SERVER
// ============================================================
// Port 3000 is the standard "development" port. When you deploy
// to a real server, the PORT environment variable will override this.
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log('');
  console.log('========================================');
  console.log('  AgentBucks PoC server is running!');
  console.log('========================================');
  console.log(`  URL: http://localhost:${PORT}`);
  console.log('');
  console.log('  Available endpoints:');
  console.log(`  GET  http://localhost:${PORT}/tasks`);
  console.log(`  POST http://localhost:${PORT}/tasks/:id/complete`);
  console.log('');
  console.log('  To test, open a new terminal and run:');
  console.log('  node test-agent.js');
  console.log('========================================');
  console.log('');
});
