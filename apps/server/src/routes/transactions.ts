import prisma from "@scanPe/db";
import { Router } from "express";
import { requireAuth } from "../middleware/auth";

const router = Router();

// All routes require authentication
router.use(requireAuth);

/**
 * GET /transactions
 * Fetch user's transactions, sorted by date descending.
 * Query params: ?limit=20&offset=0
 */
router.get("/", async (req, res) => {
	try {
		const userId = req.userId!;
		const limit = Math.min(Number(req.query.limit) || 50, 100);
		const offset = Number(req.query.offset) || 0;

		const [transactions, total] = await Promise.all([
			prisma.transaction.findMany({
				where: { userId },
				orderBy: { createdAt: "desc" },
				take: limit,
				skip: offset,
			}),
			prisma.transaction.count({ where: { userId } }),
		]);

		res.json({
			transactions: transactions.map((t) => ({
				...t,
				amount: Number(t.amount),
			})),
			total,
			limit,
			offset,
		});
	} catch (error) {
		console.error("[Transactions] GET error:", error);
		res.status(500).json({ error: "Failed to fetch transactions" });
	}
});

/**
 * POST /transactions
 * Create a new transaction after payment confirmation.
 */
router.post("/", async (req, res) => {
	try {
		const userId = req.userId!;
		const { amount, merchant, category, upiId, description, status } = req.body;

		if (!amount || !merchant) {
			return res
				.status(400)
				.json({ error: "Amount and merchant are required" });
		}

		const numAmount = Number.parseFloat(amount);
		if (Number.isNaN(numAmount) || numAmount <= 0) {
			return res.status(400).json({ error: "Invalid amount" });
		}

		const transaction = await prisma.transaction.create({
			data: {
				userId,
				amount: numAmount,
				merchant: merchant.toString(),
				category: category?.toString() || null,
				upiId: upiId?.toString() || null,
				description: description?.toString() || null,
				status: status === "pending" ? "pending" : "completed",
			},
		});

		res.status(201).json({
			...transaction,
			amount: Number(transaction.amount),
		});
	} catch (error) {
		console.error("[Transactions] POST error:", error);
		res.status(500).json({ error: "Failed to create transaction" });
	}
});

/**
 * GET /transactions/summary
 * Get spending summary for the current user.
 * Returns daily, monthly, and yearly totals for completed transactions.
 */
router.get("/summary", async (req, res) => {
	try {
		const userId = req.userId!;
		const now = new Date();

		// Start of today (local timezone approximation — uses UTC)
		const startOfDay = new Date(now);
		startOfDay.setHours(0, 0, 0, 0);

		// Start of month
		const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

		// Start of year
		const startOfYear = new Date(now.getFullYear(), 0, 1);

		const [dailyResult, monthlyResult, yearlyResult] = await Promise.all([
			prisma.transaction.aggregate({
				where: {
					userId,
					status: "completed",
					createdAt: { gte: startOfDay },
				},
				_sum: { amount: true },
				_count: true,
			}),
			prisma.transaction.aggregate({
				where: {
					userId,
					status: "completed",
					createdAt: { gte: startOfMonth },
				},
				_sum: { amount: true },
				_count: true,
			}),
			prisma.transaction.aggregate({
				where: {
					userId,
					status: "completed",
					createdAt: { gte: startOfYear },
				},
				_sum: { amount: true },
				_count: true,
			}),
		]);

		res.json({
			daily: {
				spent: Number(dailyResult._sum.amount || 0),
				count: dailyResult._count,
			},
			monthly: {
				spent: Number(monthlyResult._sum.amount || 0),
				count: monthlyResult._count,
			},
			yearly: {
				spent: Number(yearlyResult._sum.amount || 0),
				count: yearlyResult._count,
			},
		});
	} catch (error) {
		console.error("[Transactions] Summary error:", error);
		res.status(500).json({ error: "Failed to get transaction summary" });
	}
});

export default router;
