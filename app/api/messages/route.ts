import { PrismaClient } from "@/lib/generated/prisma";
import { NextRequest, NextResponse } from "next/server";

const prismaClient = new PrismaClient();

// GET /api/messages - Get all messages for a conversation
export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const conversationId = searchParams.get("conversationId");
        const currentUsername = searchParams.get("currentUsername");

        if (!conversationId || !currentUsername) {
            return NextResponse.json(
                { error: "conversationId and currentUsername are required" },
                { status: 400 }
            );
        }

        // Get current user
        const currentUser = await prismaClient.user.findFirst({
            where: { username: currentUsername },
        });

        if (!currentUser) {
            return NextResponse.json(
                { error: "User not found" },
                { status: 404 }
            );
        }

        // Fetch all messages for the conversation
        const messages = await prismaClient.message.findMany({
            where: {
                conversationId: parseInt(conversationId),
            },
            include: {
                sender: {
                    select: {
                        id: true,
                        fullname: true,
                        usertype: true,
                    },
                },
            },
            orderBy: {
                createdAt: "asc",
            },
        });

        // Mark unread messages from other users as read
        await prismaClient.message.updateMany({
            where: {
                conversationId: parseInt(conversationId),
                senderId: { not: currentUser.id },
                isRead: false,
            },
            data: {
                isRead: true,
            },
        });

        return NextResponse.json(messages);
    } catch (error) {
        console.error("Error fetching messages:", error);
        return NextResponse.json(
            { error: "Failed to fetch messages" },
            { status: 500 }
        );
    }
}

// POST /api/messages - Send a new message
export async function POST(req: NextRequest) {
    try {
        const { conversationId, senderUsername, content } = await req.json();

        if (!conversationId || !senderUsername || !content) {
            return NextResponse.json(
                { error: "Missing required fields" },
                { status: 400 }
            );
        }

        // Get sender
        const sender = await prismaClient.user.findFirst({
            where: { username: senderUsername },
        });

        if (!sender) {
            return NextResponse.json(
                { error: "Sender not found" },
                { status: 404 }
            );
        }

        // Get conversation with participants
        const conversation = await prismaClient.conversation.findUnique({
            where: { id: parseInt(conversationId) },
            include: {
                student: true,
                professor: true,
                messages: {
                    orderBy: { createdAt: "desc" },
                    take: 1,
                },
            },
        });

        if (!conversation) {
            return NextResponse.json(
                { error: "Conversation not found" },
                { status: 404 }
            );
        }

        // Create the message
        const message = await prismaClient.message.create({
            data: {
                conversationId: parseInt(conversationId),
                senderId: sender.id,
                content: content.trim(),
            },
            include: {
                sender: {
                    select: {
                        id: true,
                        fullname: true,
                        usertype: true,
                    },
                },
            },
        });

        // Update conversation's lastMessageAt
        await prismaClient.conversation.update({
            where: { id: parseInt(conversationId) },
            data: { lastMessageAt: new Date() },
        });

        // Determine recipient
        const recipient = sender.id === conversation.studentId
            ? conversation.professor
            : conversation.student;

        // Email throttling: Check if last message was sent > 15 minutes ago
        const lastMessage = conversation.messages[0];
        const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);

        const shouldSendEmail = !lastMessage ||
            new Date(lastMessage.createdAt) < fifteenMinutesAgo;

        if (shouldSendEmail) {
            // Send email notification (don't block on it)
            try {
                await fetch(`${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/send-message-notification`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        to: recipient.username,
                        recipientName: recipient.fullname,
                        senderName: sender.fullname,
                    }),
                });
            } catch (emailError) {
                console.error("Error sending email notification:", emailError);
                // Don't fail the request if email fails
            }
        }

        return NextResponse.json({
            message: "Message sent successfully",
            data: message,
        });
    } catch (error) {
        console.error("Error sending message:", error);
        return NextResponse.json(
            { error: "Failed to send message" },
            { status: 500 }
        );
    }
}
