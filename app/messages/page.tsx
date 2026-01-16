"use client"

import type React from "react"
import { useState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { ArrowLeft, Send, MessageSquare, User } from "lucide-react"
import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem,
} from "@/components/ui/dropdown-menu"

interface Conversation {
    id: number
    lastMessageAt: string
    lastMessage: string | null
    unreadCount: number
    otherUser: {
        id: number
        fullname: string
        usertype: string
        department: string | null
    }
}

interface Message {
    id: number
    conversationId: number
    senderId: number
    content: string
    createdAt: string
    isRead: boolean
    sender: {
        id: number
        fullname: string
        usertype: string
    }
}

export default function MessagesPage() {
    const router = useRouter()
    const [conversations, setConversations] = useState<Conversation[]>([])
    const [selectedConversationId, setSelectedConversationId] = useState<number | null>(null)
    const [messages, setMessages] = useState<Message[]>([])
    const [messageInput, setMessageInput] = useState("")
    const [isLoading, setIsLoading] = useState(true)
    const [isSending, setIsSending] = useState(false)
    const [currentUserId, setCurrentUserId] = useState<number | null>(null)
    const messagesEndRef = useRef<HTMLDivElement>(null)

    // Fetch conversations on mount
    useEffect(() => {
        const fetchConversations = async () => {
            try {
                const username = localStorage.getItem("username")
                if (!username) {
                    router.push("/signin")
                    return
                }

                // Get current user ID
                const userResponse = await fetch(`/api/user?username=${username}`)
                const userData = await userResponse.json()
                if (userData.id) {
                    setCurrentUserId(userData.id)
                }

                const response = await fetch(`/api/conversations?username=${username}`)
                const data = await response.json()
                setConversations(Array.isArray(data) ? data : [])
            } catch (error) {
                console.error("Error fetching conversations:", error)
            } finally {
                setIsLoading(false)
            }
        }

        fetchConversations()
    }, [router])

    // Fetch messages when conversation is selected
    useEffect(() => {
        if (!selectedConversationId) return

        const fetchMessages = async () => {
            try {
                const username = localStorage.getItem("username")
                if (!username) return

                const response = await fetch(
                    `/api/messages?conversationId=${selectedConversationId}&currentUsername=${username}`
                )
                const data = await response.json()
                setMessages(Array.isArray(data) ? data : [])

                // Update the unread count in conversations list
                setConversations(prev =>
                    prev.map(conv =>
                        conv.id === selectedConversationId
                            ? { ...conv, unreadCount: 0 }
                            : conv
                    )
                )
            } catch (error) {
                console.error("Error fetching messages:", error)
            }
        }

        fetchMessages()
    }, [selectedConversationId])

    // Auto-scroll to bottom when messages change
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
    }, [messages])

    // Handle sending a message
    const handleSendMessage = async () => {
        if (!messageInput.trim() || !selectedConversationId || isSending) return

        setIsSending(true)

        try {
            const username = localStorage.getItem("username")
            if (!username) return

            const response = await fetch("/api/messages", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    conversationId: selectedConversationId,
                    senderUsername: username,
                    content: messageInput.trim(),
                }),
            })

            if (response.ok) {
                const data = await response.json()
                setMessages(prev => [...prev, data.data])
                setMessageInput("")

                // Update last message in conversations list
                setConversations(prev =>
                    prev.map(conv =>
                        conv.id === selectedConversationId
                            ? { ...conv, lastMessage: messageInput.trim(), lastMessageAt: new Date().toISOString() }
                            : conv
                    )
                )
            }
        } catch (error) {
            console.error("Error sending message:", error)
            alert("Failed to send message")
        } finally {
            setIsSending(false)
        }
    }

    // Handle Ctrl+Enter to send
    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.ctrlKey && e.key === "Enter") {
            e.preventDefault()
            handleSendMessage()
        }
    }

    // Format timestamp (smart format)
    const formatTimestamp = (dateString: string) => {
        const date = new Date(dateString)
        const now = new Date()
        const isToday = date.toDateString() === now.toDateString()

        if (isToday) {
            return date.toLocaleTimeString("en-US", {
                hour: "numeric",
                minute: "2-digit",
                hour12: true,
            })
        } else {
            return date.toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
            })
        }
    }

    // Get selected conversation details
    const selectedConversation = conversations.find(c => c.id === selectedConversationId)

    // Loading state
    if (isLoading) {
        return (
            <div className="min-h-screen relative overflow-hidden flex items-center justify-center">
                <video autoPlay loop muted playsInline className="absolute inset-0 w-full h-full object-cover z-0">
                    <source src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/bg2-tLU0DEFgAsUZ02DIGR1zvmOZASOwHW.mp4" type="video/mp4" />
                </video>
                <div className="absolute inset-0 bg-black/40 z-1" />
                <div className="relative z-10 text-center">
                    <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-cyan-400 mx-auto mb-4"></div>
                    <p className="text-cyan-300 font-mono text-lg tracking-[0.1em] uppercase">
                        LOADING_MESSAGES...
                    </p>
                </div>
            </div>
        )
    }

    return (
        <div className="min-h-screen relative overflow-hidden">
            {/* Video background */}
            <video autoPlay loop muted playsInline className="absolute inset-0 w-full h-full object-cover z-0">
                <source src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/bg2-tLU0DEFgAsUZ02DIGR1zvmOZASOwHW.mp4" type="video/mp4" />
            </video>
            <div className="absolute inset-0 bg-black/40 z-1" />

            <div className="relative z-10 h-screen flex flex-col">
                {/* Header */}
                <div className="flex items-center justify-between p-4 border-b border-cyan-400/20">
                    <div className="flex items-center gap-3">
                        <Button
                            onClick={() => router.push("/dashboard")}
                            variant="outline"
                            className="border-cyan-400/30 hover:bg-cyan-400/10 bg-black/60 text-cyan-300 font-mono"
                        >
                            <ArrowLeft className="h-4 w-4 mr-2" />
                            Dashboard
                        </Button>
                        <h1 className="text-2xl font-bold text-cyan-400 font-mono tracking-[0.05em] uppercase">
                            Messages
                        </h1>
                    </div>

                    {/* Profile dropdown */}
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button className="h-10 w-10 rounded-full bg-black/60 border border-cyan-400/20 backdrop-blur-md hover:bg-black/80 hover:border-cyan-400/40 flex items-center justify-center transition-all">
                                <User className="h-5 w-5 text-cyan-300" />
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-40 bg-black/90 backdrop-blur-md border-cyan-400/30">
                            <DropdownMenuItem
                                className="text-cyan-300 font-mono cursor-pointer focus:bg-cyan-400/20 focus:text-cyan-100"
                                onClick={() => router.push('/profile')}
                            >
                                Profile
                            </DropdownMenuItem>
                            <DropdownMenuItem
                                className="text-red-400 font-mono cursor-pointer focus:bg-red-400/20 focus:text-red-300"
                                onClick={() => {
                                    localStorage.removeItem("username")
                                    router.push('/signin')
                                }}
                            >
                                Logout
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>

                {/* Main content - Split screen */}
                <div className="flex-1 flex overflow-hidden">
                    {/* Sidebar - Conversation list */}
                    <div
                        className={`w-full md:w-80 lg:w-96 border-r border-cyan-400/20 flex flex-col bg-black/40 backdrop-blur-md ${selectedConversationId ? "hidden md:flex" : "flex"
                            }`}
                    >
                        <div className="p-4 border-b border-cyan-400/20">
                            <h2 className="text-cyan-300 font-mono text-sm tracking-[0.2em] uppercase">
                                Conversations
                            </h2>
                        </div>

                        <div className="flex-1 overflow-y-auto">
                            {conversations.length === 0 ? (
                                <div className="p-8 text-center">
                                    <MessageSquare className="h-12 w-12 text-cyan-400/30 mx-auto mb-4" />
                                    <p className="text-cyan-300/70 font-mono text-sm">
                                        No conversations yet.
                                    </p>
                                    <p className="text-cyan-300/50 font-mono text-xs mt-2">
                                        Conversations appear when you have accepted applications.
                                    </p>
                                </div>
                            ) : (
                                conversations.map((conv) => (
                                    <button
                                        key={conv.id}
                                        onClick={() => setSelectedConversationId(conv.id)}
                                        className={`w-full p-4 flex items-start gap-3 border-b border-cyan-400/10 hover:bg-cyan-400/5 transition-colors text-left ${selectedConversationId === conv.id ? "bg-cyan-400/10" : ""
                                            }`}
                                    >
                                        <Avatar className="h-10 w-10 bg-cyan-900/50 border border-cyan-400/30">
                                            <AvatarFallback className="bg-transparent text-cyan-400 font-mono">
                                                {conv.otherUser.fullname.charAt(0).toUpperCase()}
                                            </AvatarFallback>
                                        </Avatar>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className={`font-mono text-sm truncate ${conv.unreadCount > 0 ? "text-cyan-300 font-bold" : "text-cyan-300"
                                                    }`}>
                                                    {conv.otherUser.fullname}
                                                </span>
                                                <span className="text-cyan-400/50 font-mono text-xs whitespace-nowrap">
                                                    {formatTimestamp(conv.lastMessageAt)}
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between gap-2 mt-1">
                                                <p className="text-cyan-100/50 font-mono text-xs truncate">
                                                    {conv.otherUser.usertype === "professor" ? "Professor" : "Student"} • {conv.otherUser.department || "No dept"}
                                                </p>
                                                {conv.unreadCount > 0 && (
                                                    <span className="flex-shrink-0 w-2 h-2 rounded-full bg-red-500" />
                                                )}
                                            </div>
                                            {conv.lastMessage && (
                                                <p className="text-cyan-100/40 font-mono text-xs truncate mt-1">
                                                    {conv.lastMessage}
                                                </p>
                                            )}
                                        </div>
                                    </button>
                                ))
                            )}
                        </div>
                    </div>

                    {/* Chat area */}
                    <div
                        className={`flex-1 flex flex-col ${!selectedConversationId ? "hidden md:flex" : "flex"
                            }`}
                    >
                        {!selectedConversationId ? (
                            /* No conversation selected */
                            <div className="flex-1 flex items-center justify-center">
                                <div className="text-center">
                                    <MessageSquare className="h-16 w-16 text-cyan-400/20 mx-auto mb-4" />
                                    <p className="text-cyan-300/50 font-mono text-lg">
                                        Select a conversation to start chatting
                                    </p>
                                </div>
                            </div>
                        ) : (
                            <>
                                {/* Chat header */}
                                <div className="p-4 border-b border-cyan-400/20 bg-black/40 backdrop-blur-md flex items-center gap-3">
                                    <Button
                                        onClick={() => setSelectedConversationId(null)}
                                        variant="ghost"
                                        className="md:hidden text-cyan-300 hover:bg-cyan-400/10"
                                    >
                                        <ArrowLeft className="h-4 w-4" />
                                    </Button>
                                    <Avatar className="h-10 w-10 bg-cyan-900/50 border border-cyan-400/30">
                                        <AvatarFallback className="bg-transparent text-cyan-400 font-mono">
                                            {selectedConversation?.otherUser.fullname.charAt(0).toUpperCase()}
                                        </AvatarFallback>
                                    </Avatar>
                                    <div>
                                        <h3 className="text-cyan-300 font-mono font-bold">
                                            {selectedConversation?.otherUser.fullname}
                                        </h3>
                                        <p className="text-cyan-400/50 font-mono text-xs">
                                            {selectedConversation?.otherUser.usertype === "professor" ? "Professor" : "Student"} • {selectedConversation?.otherUser.department || "No department"}
                                        </p>
                                    </div>
                                </div>

                                {/* Messages area */}
                                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                                    {messages.length === 0 ? (
                                        <div className="text-center py-8">
                                            <p className="text-cyan-300/50 font-mono text-sm">
                                                No messages yet. Start the conversation!
                                            </p>
                                        </div>
                                    ) : (
                                        messages.map((msg) => {
                                            const isMe = msg.senderId === currentUserId
                                            return (
                                                <div
                                                    key={msg.id}
                                                    className={`flex ${isMe ? "justify-end" : "justify-start"}`}
                                                >
                                                    <div
                                                        className={`max-w-[75%] p-3 rounded-lg ${isMe
                                                                ? "bg-cyan-900/50 border border-cyan-400/30"
                                                                : "bg-gray-800/80 border border-gray-600/30"
                                                            }`}
                                                    >
                                                        <p className="text-cyan-100 font-mono text-sm whitespace-pre-wrap break-words">
                                                            {msg.content}
                                                        </p>
                                                        <p className={`text-xs mt-1 ${isMe ? "text-cyan-400/50" : "text-gray-400/50"} font-mono text-right`}>
                                                            {formatTimestamp(msg.createdAt)}
                                                        </p>
                                                    </div>
                                                </div>
                                            )
                                        })
                                    )}
                                    <div ref={messagesEndRef} />
                                </div>

                                {/* Message input */}
                                <div className="p-4 border-t border-cyan-400/20 bg-black/40 backdrop-blur-md">
                                    <div className="flex gap-3">
                                        <Textarea
                                            value={messageInput}
                                            onChange={(e) => setMessageInput(e.target.value)}
                                            onKeyDown={handleKeyDown}
                                            placeholder="Type a message... (Ctrl+Enter to send)"
                                            className="flex-1 min-h-[60px] max-h-[150px] bg-slate-900/60 border-cyan-400/30 focus:ring-cyan-400 focus:border-cyan-400 text-cyan-100 font-mono placeholder:text-slate-500 resize-none"
                                        />
                                        <Button
                                            onClick={handleSendMessage}
                                            disabled={!messageInput.trim() || isSending}
                                            className="h-auto px-6 bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-400 hover:to-blue-400 text-white font-mono font-bold tracking-[0.15em] uppercase border border-cyan-400/50 shadow-lg shadow-cyan-500/25 disabled:opacity-50"
                                        >
                                            <Send className="h-5 w-5" />
                                        </Button>
                                    </div>
                                    <p className="text-cyan-400/30 font-mono text-xs mt-2">
                                        Press Ctrl+Enter or click Send
                                    </p>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}
