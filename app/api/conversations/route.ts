"use client"

import { PrismaClient } from "@/lib/generated/prisma";
import { NextRequest, NextResponse } from "next/server";

const prismaClient = new PrismaClient();

// GET /api/conversations - Get all conversations for a user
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

    // Find the current user
    const currentUser = await prismaClient.user.findFirst({
      where: { username },
    });

    if (!currentUser) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }

    // Find all accepted applications involving this user
    let acceptedApplications;
    
    if (currentUser.usertype === "student") {
      // Student: find applications where they are the student
      acceptedApplications = await prismaClient.application.findMany({
        where: {
          studentId: currentUser.id,
          status: "accepted",
        },
        include: {
          project: {
            include: {
              professor: true,
            },
          },
        },
      });
    } else {
      // Professor: find applications where they own the project
      acceptedApplications = await prismaClient.application.findMany({
        where: {
          project: {
            professorId: currentUser.id,
          },
          status: "accepted",
        },
        include: {
          student: true,
          project: true,
        },
      });
    }

    // Get unique user pairs (student-professor) from accepted applications
    const userPairs = new Set<string>();
    const pairDetails: { studentId: number; professorId: number; otherUser: any }[] = [];

    for (const app of acceptedApplications) {
      let studentId: number;
      let professorId: number;
      let otherUser: any;

      if (currentUser.usertype === "student") {
        studentId = currentUser.id;
        professorId = app.project.professorId;
        otherUser = app.project.professor;
      } else {
        studentId = app.studentId;
        professorId = currentUser.id;
        otherUser = app.student;
      }

      const pairKey = `${studentId}-${professorId}`;
      if (!userPairs.has(pairKey)) {
        userPairs.add(pairKey);
        pairDetails.push({ studentId, professorId, otherUser });
      }
    }

    // Ensure conversations exist for all pairs (self-healing)
    const conversations = [];

    for (const pair of pairDetails) {
      // Find or create conversation
      let conversation = await prismaClient.conversation.findUnique({
        where: {
          studentId_professorId: {
            studentId: pair.studentId,
            professorId: pair.professorId,
          },
        },
        include: {
          messages: {
            orderBy: { createdAt: "desc" },
            take: 1,
          },
        },
      });

      if (!conversation) {
        // Create conversation if it doesn't exist
        conversation = await prismaClient.conversation.create({
          data: {
            studentId: pair.studentId,
            professorId: pair.professorId,
          },
          include: {
            messages: {
              orderBy: { createdAt: "desc" },
              take: 1,
            },
          },
        });
      }

      // Count unread messages (where sender is not current user)
      const unreadCount = await prismaClient.message.count({
        where: {
          conversationId: conversation.id,
          senderId: { not: currentUser.id },
          isRead: false,
        },
      });

      conversations.push({
        id: conversation.id,
        lastMessageAt: conversation.lastMessageAt,
        lastMessage: conversation.messages[0]?.content || null,
        unreadCount,
        otherUser: {
          id: pair.otherUser.id,
          fullname: pair.otherUser.fullname,
          usertype: pair.otherUser.usertype,
          department: pair.otherUser.department,
        },
      });
    }

    // Sort by lastMessageAt descending
    conversations.sort((a, b) => 
      new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime()
    );

    return NextResponse.json(conversations);
  } catch (error) {
    console.error("Error fetching conversations:", error);
    return NextResponse.json(
      { error: "Failed to fetch conversations" },
      { status: 500 }
    );
  }
}
