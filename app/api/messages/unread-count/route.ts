import { PrismaClient } from "@/lib/generated/prisma";
import { NextRequest, NextResponse } from "next/server";

const prismaClient = new PrismaClient();

// GET /api/messages/unread-count - Get total unread message count for sidebar badge
export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const username = searchParams.get("username");

        if (!username) {
            return NextResponse.json(
                { error: "Username is required" },
                { status: 400 }
            );
        }

        // Get current user
        const currentUser = await prismaClient.user.findFirst({
            where: { username },
        });

        if (!currentUser) {
            return NextResponse.json(
                { error: "User not found" },
                { status: 404 }
            );
        }

        // Get all conversation IDs for this user
        let conversationIds: number[] = [];

        if (currentUser.usertype === "student") {
            const conversations = await prismaClient.conversation.findMany({
                where: { studentId: currentUser.id },
                select: { id: true },
            });
            conversationIds = conversations.map(c => c.id);
        } else {
            const conversations = await prismaClient.conversation.findMany({
                where: { professorId: currentUser.id },
                select: { id: true },
            });
            conversationIds = conversations.map(c => c.id);
        }

        // Count unread messages across all conversations
        const unreadCount = await prismaClient.message.count({
            where: {
                conversationId: { in: conversationIds },
                senderId: { not: currentUser.id },
                isRead: false,
            },
        });

        return NextResponse.json({ count: unreadCount });
    } catch (error) {
        console.error("Error fetching unread count:", error);
        return NextResponse.json(
            { error: "Failed to fetch unread count" },
            { status: 500 }
        );
    }
}
