import { auth } from "@scanPe/auth";
import { fromNodeHeaders } from "better-auth/node";
import type { NextFunction, Request, Response } from "express";

// Extend Express Request with userId
declare global {
	namespace Express {
		interface Request {
			userId?: string;
		}
	}
}

/**
 * Auth middleware that verifies the Bearer token from the Authorization header
 * and attaches the userId to the request object.
 */
export async function requireAuth(
	req: Request,
	res: Response,
	next: NextFunction,
) {
	try {
		const session = await auth.api.getSession({
			headers: fromNodeHeaders(req.headers),
		});

		if (!session?.user?.id) {
			return res.status(401).json({ error: "Unauthorized" });
		}

		req.userId = session.user.id;
		next();
	} catch (error) {
		console.error("[Auth Middleware] Error:", error);
		return res.status(401).json({ error: "Unauthorized" });
	}
}
