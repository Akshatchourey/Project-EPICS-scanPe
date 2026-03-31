import { Feather } from "@expo/vector-icons";
import * as Linking from "expo-linking";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
	ActivityIndicator,
	Alert,
	AppState,
	Dimensions,
	KeyboardAvoidingView,
	Platform,
	ScrollView,
	Text,
	TextInput,
	TouchableOpacity,
	View,
} from "react-native";

import { Container } from "@/components/container";
import { useCreateTransaction } from "@/lib/api/transactions";
import { useBudget } from "@/lib/budget-context";
import { useColorScheme } from "@/lib/theme-provider";
import { buildAppSpecificUpiUrl, UPI_APPS, type UpiApp } from "@/lib/upi-utils";
import type { UpiQrData } from "@/types/transaction";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

type PaymentStep = "confirm" | "choose-app" | "waiting" | "result";

export default function PaymentScreen() {
	const { colorScheme } = useColorScheme();
	const isDark = colorScheme === "dark";
	const params = useLocalSearchParams<{ upiData: string }>();
	const createTransaction = useCreateTransaction();
	const { addTransaction } = useBudget();

	// Parse UPI data from route params
	const upiData: UpiQrData | null = useMemo(() => {
		if (!params.upiData) return null;
		try {
			return JSON.parse(params.upiData);
		} catch {
			return null;
		}
	}, [params.upiData]);

	const [step, setStep] = useState<PaymentStep>("confirm");
	const [amount, setAmount] = useState(upiData?.am || "");
	const [note, setNote] = useState(upiData?.tn || "");
	const [selectedApp, setSelectedApp] = useState<UpiApp | null>(null);
	const [paymentConfirmed, setPaymentConfirmed] = useState<boolean | null>(
		null,
	);
	const [isSaving, setIsSaving] = useState(false);

	// Track when user leaves the app (to detect return from UPI app)
	useEffect(() => {
		if (step !== "waiting") return;

		const subscription = AppState.addEventListener("change", (nextState) => {
			if (nextState === "active" && step === "waiting") {
				// User returned to the app — show confirmation dialog
				setStep("result");
			}
		});

		return () => subscription.remove();
	}, [step]);

	// Handle invalid UPI data
	if (!upiData) {
		return (
			<Container>
				<View className="flex-1 items-center justify-center p-6">
					<Feather name="alert-triangle" size={48} color="#EF4444" />
					<Text
						className={`mt-4 text-center font-semibold text-lg ${
							isDark ? "text-white" : "text-gray-900"
						}`}
					>
						Invalid QR Code
					</Text>
					<Text
						className={`mt-2 text-center ${
							isDark ? "text-gray-400" : "text-gray-500"
						}`}
					>
						The scanned QR code does not contain valid UPI payment information.
					</Text>
					<TouchableOpacity
						onPress={() => router.back()}
						className="mt-6 rounded-xl bg-emerald-500 px-8 py-4"
					>
						<Text className="font-bold text-white">Go Back</Text>
					</TouchableOpacity>
				</View>
			</Container>
		);
	}

	const handleOpenUpiApp = async (app: UpiApp) => {
		setSelectedApp(app);

		const upiUrl = buildAppSpecificUpiUrl(upiData, app, amount || undefined);

		try {
			const canOpen = await Linking.canOpenURL(upiUrl);
			if (canOpen) {
				setStep("waiting");
				await Linking.openURL(upiUrl);
			} else {
				// Fallback to generic UPI URL
				const genericUrl = buildAppSpecificUpiUrl(
					upiData,
					UPI_APPS[UPI_APPS.length - 1], // "Any UPI App"
					amount || undefined,
				);
				const canOpenGeneric = await Linking.canOpenURL(genericUrl);
				if (canOpenGeneric) {
					setStep("waiting");
					await Linking.openURL(genericUrl);
				} else {
					Alert.alert(
						"App Not Found",
						`${app.name} is not installed. Please try another UPI app.`,
					);
				}
			}
		} catch {
			Alert.alert(
				"Error",
				"Could not open the payment app. Please try another app.",
			);
		}
	};

	const handleSaveTransaction = useCallback(async () => {
		if (!upiData || !amount) return;

		setIsSaving(true);
		try {
			const numAmount = Number.parseFloat(amount);
			if (Number.isNaN(numAmount) || numAmount <= 0) {
				Alert.alert("Error", "Invalid amount");
				setIsSaving(false);
				return;
			}

			await createTransaction.mutateAsync({
				amount: numAmount,
				merchant: upiData.pn || "Unknown Merchant",
				category: "Payment",
				upiId: upiData.pa,
				description: note || `UPI payment to ${upiData.pn}`,
				status: "completed",
			});

			// Update local budget context
			addTransaction(numAmount);

			setPaymentConfirmed(true);
		} catch (err: any) {
			Alert.alert(
				"Save Failed",
				err?.message || "Could not save the transaction. Please try again.",
			);
		} finally {
			setIsSaving(false);
		}
	}, [upiData, amount, note, createTransaction, addTransaction]);

	const handlePaymentFailed = () => {
		setPaymentConfirmed(false);

		// Record as failed transaction
		if (upiData && amount) {
			const numAmount = Number.parseFloat(amount);
			if (!Number.isNaN(numAmount) && numAmount > 0) {
				createTransaction.mutate({
					amount: numAmount,
					merchant: upiData.pn || "Unknown Merchant",
					category: "Payment",
					upiId: upiData.pa,
					description: note || `UPI payment to ${upiData.pn}`,
					status: "failed",
				});
			}
		}
	};

	// ─── Step 1: Confirm Payment Details ───
	const renderConfirmStep = () => (
		<ScrollView
			className="flex-1"
			showsVerticalScrollIndicator={false}
			contentContainerStyle={{ paddingBottom: 40 }}
		>
			{/* Payee Card */}
			<View className="items-center px-6 pt-8 pb-6">
				<View
					style={{
						width: 80,
						height: 80,
						borderRadius: 40,
						backgroundColor: isDark ? "#1F2937" : "#F0FDF4",
						justifyContent: "center",
						alignItems: "center",
						borderWidth: 3,
						borderColor: "#10B981",
					}}
				>
					<Text
						style={{
							fontSize: 32,
							fontWeight: "bold",
							color: "#10B981",
						}}
					>
						{(upiData.pn || "?")[0].toUpperCase()}
					</Text>
				</View>
				<Text
					className={`mt-4 text-center font-bold text-2xl ${
						isDark ? "text-white" : "text-gray-900"
					}`}
				>
					{upiData.pn || "Unknown"}
				</Text>
				<Text
					className={`mt-1 text-center ${
						isDark ? "text-gray-400" : "text-gray-500"
					}`}
				>
					{upiData.pa}
				</Text>
			</View>

			{/* Amount Input */}
			<View className="mb-4 px-6">
				<Text
					className={`mb-2 font-medium ${
						isDark ? "text-gray-300" : "text-gray-700"
					}`}
				>
					Amount (₹)
				</Text>
				<View
					className={`flex-row items-center rounded-2xl border-2 px-5 py-4 ${
						isDark ? "border-gray-700 bg-gray-800" : "border-gray-200 bg-white"
					}`}
					style={{
						shadowColor: "#10B981",
						shadowOffset: { width: 0, height: 2 },
						shadowOpacity: 0.08,
						shadowRadius: 8,
						elevation: 2,
					}}
				>
					<Text
						className={`mr-3 font-bold text-2xl ${
							isDark ? "text-emerald-400" : "text-emerald-600"
						}`}
					>
						₹
					</Text>
					<TextInput
						value={amount}
						onChangeText={setAmount}
						placeholder="0"
						placeholderTextColor={isDark ? "#4B5563" : "#D1D5DB"}
						keyboardType="decimal-pad"
						className={`flex-1 font-bold text-3xl ${
							isDark ? "text-white" : "text-gray-900"
						}`}
						style={{ paddingVertical: 0 }}
					/>
				</View>
			</View>

			{/* Note Input */}
			<View className="mb-6 px-6">
				<Text
					className={`mb-2 font-medium ${
						isDark ? "text-gray-300" : "text-gray-700"
					}`}
				>
					Note (optional)
				</Text>
				<View
					className={`flex-row items-center rounded-2xl border-2 px-5 py-4 ${
						isDark ? "border-gray-700 bg-gray-800" : "border-gray-200 bg-white"
					}`}
				>
					<Feather
						name="message-circle"
						size={20}
						color={isDark ? "#6B7280" : "#9CA3AF"}
					/>
					<TextInput
						value={note}
						onChangeText={setNote}
						placeholder="Add a message..."
						placeholderTextColor={isDark ? "#4B5563" : "#D1D5DB"}
						className={`ml-3 flex-1 text-base ${
							isDark ? "text-white" : "text-gray-900"
						}`}
						style={{ paddingVertical: 0 }}
					/>
				</View>
			</View>

			{/* Payment Details Card */}
			<View className="mb-6 px-6">
				<View
					className={`rounded-2xl border p-5 ${
						isDark
							? "border-gray-800 bg-gray-900"
							: "border-gray-100 bg-gray-50"
					}`}
				>
					<Text
						className={`mb-3 font-semibold text-sm ${
							isDark ? "text-gray-400" : "text-gray-500"
						}`}
					>
						PAYMENT DETAILS
					</Text>
					<DetailRow label="Payee UPI ID" value={upiData.pa} isDark={isDark} />
					<DetailRow
						label="Payee Name"
						value={upiData.pn || "—"}
						isDark={isDark}
					/>
					{upiData.mc && (
						<DetailRow
							label="Merchant Code"
							value={upiData.mc}
							isDark={isDark}
						/>
					)}
					<DetailRow
						label="Currency"
						value={upiData.cu || "INR"}
						isDark={isDark}
						isLast
					/>
				</View>
			</View>

			{/* Proceed Button */}
			<View className="px-6">
				<TouchableOpacity
					onPress={() => {
						if (!amount || Number.parseFloat(amount) <= 0) {
							Alert.alert(
								"Enter Amount",
								"Please enter a valid payment amount.",
							);
							return;
						}
						setStep("choose-app");
					}}
					className="rounded-2xl bg-emerald-500 py-5"
					style={{
						shadowColor: "#10B981",
						shadowOffset: { width: 0, height: 6 },
						shadowOpacity: 0.35,
						shadowRadius: 12,
						elevation: 8,
					}}
				>
					<Text className="text-center font-bold text-lg text-white">
						Choose Payment App →
					</Text>
				</TouchableOpacity>
			</View>
		</ScrollView>
	);

	// ─── Step 2: Choose UPI App ───
	const renderChooseAppStep = () => (
		<ScrollView
			className="flex-1"
			showsVerticalScrollIndicator={false}
			contentContainerStyle={{ paddingBottom: 40 }}
		>
			{/* Summary */}
			<View className="items-center px-6 pt-8 pb-6">
				<Text
					className={`font-bold text-4xl ${
						isDark ? "text-white" : "text-gray-900"
					}`}
				>
					₹{Number.parseFloat(amount || "0").toFixed(2)}
				</Text>
				<Text className={`mt-2 ${isDark ? "text-gray-400" : "text-gray-500"}`}>
					to {upiData.pn || upiData.pa}
				</Text>
			</View>

			{/* App Grid */}
			<View className="px-6">
				<Text
					className={`mb-4 font-semibold text-sm ${
						isDark ? "text-gray-400" : "text-gray-500"
					}`}
				>
					SELECT UPI APP
				</Text>

				{UPI_APPS.map((app) => (
					<TouchableOpacity
						key={app.name}
						onPress={() => handleOpenUpiApp(app)}
						className={`mb-3 flex-row items-center rounded-2xl border-2 p-4 ${
							isDark
								? "border-gray-700 bg-gray-800"
								: "border-gray-200 bg-white"
						}`}
						style={{
							shadowColor: app.color,
							shadowOffset: { width: 0, height: 2 },
							shadowOpacity: 0.1,
							shadowRadius: 6,
							elevation: 2,
						}}
					>
						<View
							style={{
								width: 48,
								height: 48,
								borderRadius: 14,
								backgroundColor: `${app.color}18`,
								justifyContent: "center",
								alignItems: "center",
							}}
						>
							<Feather name={app.icon as any} size={22} color={app.color} />
						</View>
						<Text
							className={`ml-4 flex-1 font-semibold text-base ${
								isDark ? "text-white" : "text-gray-900"
							}`}
						>
							{app.name}
						</Text>
						<Feather
							name="chevron-right"
							size={20}
							color={isDark ? "#6B7280" : "#9CA3AF"}
						/>
					</TouchableOpacity>
				))}
			</View>

			{/* Back Button */}
			<View className="mt-4 px-6">
				<TouchableOpacity
					onPress={() => setStep("confirm")}
					className={`rounded-2xl border-2 py-4 ${
						isDark ? "border-gray-700 bg-gray-800" : "border-gray-200 bg-white"
					}`}
				>
					<Text
						className={`text-center font-semibold ${
							isDark ? "text-gray-300" : "text-gray-600"
						}`}
					>
						← Edit Payment Details
					</Text>
				</TouchableOpacity>
			</View>
		</ScrollView>
	);

	// ─── Step 3: Waiting for Payment ───
	const renderWaitingStep = () => (
		<View className="flex-1 items-center justify-center p-6">
			<ActivityIndicator size="large" color="#10B981" />
			<Text
				className={`mt-6 text-center font-semibold text-lg ${
					isDark ? "text-white" : "text-gray-900"
				}`}
			>
				Waiting for Payment...
			</Text>
			<Text
				className={`mt-2 text-center ${
					isDark ? "text-gray-400" : "text-gray-500"
				}`}
			>
				Complete the payment in {selectedApp?.name || "your UPI app"} and return
				here.
			</Text>

			<TouchableOpacity
				onPress={() => setStep("result")}
				className={`mt-8 rounded-xl px-6 py-3 ${
					isDark ? "bg-gray-800" : "bg-gray-100"
				}`}
			>
				<Text
					className={`font-medium ${
						isDark ? "text-gray-300" : "text-gray-600"
					}`}
				>
					I've completed the payment
				</Text>
			</TouchableOpacity>
		</View>
	);

	// ─── Step 4: Payment Result & Confirmation ───
	const renderResultStep = () => {
		// Still asking the user
		if (paymentConfirmed === null) {
			return (
				<View className="flex-1 items-center justify-center p-6">
					<View
						style={{
							width: 80,
							height: 80,
							borderRadius: 40,
							backgroundColor: isDark ? "#1F2937" : "#FEF3C7",
							justifyContent: "center",
							alignItems: "center",
						}}
					>
						<Feather name="help-circle" size={40} color="#F59E0B" />
					</View>

					<Text
						className={`mt-6 text-center font-bold text-xl ${
							isDark ? "text-white" : "text-gray-900"
						}`}
					>
						Was the payment successful?
					</Text>
					<Text
						className={`mt-2 px-4 text-center ${
							isDark ? "text-gray-400" : "text-gray-500"
						}`}
					>
						₹{Number.parseFloat(amount || "0").toFixed(2)} to{" "}
						{upiData.pn || upiData.pa}
					</Text>

					<View className="mt-8 w-full px-4">
						{isSaving ? (
							<View className="items-center py-4">
								<ActivityIndicator size="large" color="#10B981" />
								<Text
									className={`mt-3 ${
										isDark ? "text-gray-400" : "text-gray-500"
									}`}
								>
									Saving transaction...
								</Text>
							</View>
						) : (
							<>
								<TouchableOpacity
									onPress={handleSaveTransaction}
									className="mb-3 rounded-2xl bg-emerald-500 py-5"
									style={{
										shadowColor: "#10B981",
										shadowOffset: {
											width: 0,
											height: 6,
										},
										shadowOpacity: 0.35,
										shadowRadius: 12,
										elevation: 8,
									}}
								>
									<View className="flex-row items-center justify-center">
										<Feather name="check-circle" size={22} color="#fff" />
										<Text className="ml-3 font-bold text-lg text-white">
											Yes, Payment Successful
										</Text>
									</View>
								</TouchableOpacity>

								<TouchableOpacity
									onPress={handlePaymentFailed}
									className={`rounded-2xl border-2 py-5 ${
										isDark
											? "border-red-900 bg-red-950"
											: "border-red-200 bg-red-50"
									}`}
								>
									<View className="flex-row items-center justify-center">
										<Feather name="x-circle" size={22} color="#EF4444" />
										<Text className="ml-3 font-bold text-lg text-red-500">
											No, Payment Failed
										</Text>
									</View>
								</TouchableOpacity>

								<TouchableOpacity
									onPress={() => setStep("choose-app")}
									className={`mt-3 rounded-2xl py-4 ${
										isDark ? "bg-gray-800" : "bg-gray-100"
									}`}
								>
									<Text
										className={`text-center font-medium ${
											isDark ? "text-gray-300" : "text-gray-600"
										}`}
									>
										Retry with another app
									</Text>
								</TouchableOpacity>
							</>
						)}
					</View>
				</View>
			);
		}

		// Success state
		if (paymentConfirmed) {
			return (
				<View className="flex-1 items-center justify-center p-6">
					<View
						style={{
							width: 100,
							height: 100,
							borderRadius: 50,
							backgroundColor: "#10B981",
							justifyContent: "center",
							alignItems: "center",
							shadowColor: "#10B981",
							shadowOffset: { width: 0, height: 8 },
							shadowOpacity: 0.4,
							shadowRadius: 16,
							elevation: 10,
						}}
					>
						<Feather name="check" size={50} color="#fff" />
					</View>
					<Text
						className={`mt-6 font-bold text-2xl ${
							isDark ? "text-white" : "text-gray-900"
						}`}
					>
						Payment Recorded! ✅
					</Text>
					<Text
						className={`mt-2 text-center ${
							isDark ? "text-gray-400" : "text-gray-500"
						}`}
					>
						₹{Number.parseFloat(amount || "0").toFixed(2)} paid to{" "}
						{upiData.pn || upiData.pa}
					</Text>
					<Text
						className={`mt-1 text-center text-sm ${
							isDark ? "text-emerald-400" : "text-emerald-600"
						}`}
					>
						Transaction saved to your records & budget updated
					</Text>

					<TouchableOpacity
						onPress={() => router.replace("/(app)")}
						className="mt-8 rounded-2xl bg-emerald-500 px-10 py-5"
						style={{
							shadowColor: "#10B981",
							shadowOffset: { width: 0, height: 6 },
							shadowOpacity: 0.35,
							shadowRadius: 12,
							elevation: 8,
						}}
					>
						<Text className="font-bold text-lg text-white">Done → Home</Text>
					</TouchableOpacity>

					<TouchableOpacity
						onPress={() => router.replace("/(app)/transactions")}
						className={"mt-3 rounded-xl px-6 py-3"}
					>
						<Text className="font-medium text-emerald-500">
							View Transactions
						</Text>
					</TouchableOpacity>
				</View>
			);
		}

		// Failed state
		return (
			<View className="flex-1 items-center justify-center p-6">
				<View
					style={{
						width: 100,
						height: 100,
						borderRadius: 50,
						backgroundColor: "#EF4444",
						justifyContent: "center",
						alignItems: "center",
						shadowColor: "#EF4444",
						shadowOffset: { width: 0, height: 8 },
						shadowOpacity: 0.4,
						shadowRadius: 16,
						elevation: 10,
					}}
				>
					<Feather name="x" size={50} color="#fff" />
				</View>
				<Text
					className={`mt-6 font-bold text-2xl ${
						isDark ? "text-white" : "text-gray-900"
					}`}
				>
					Payment Failed
				</Text>
				<Text
					className={`mt-2 text-center ${
						isDark ? "text-gray-400" : "text-gray-500"
					}`}
				>
					The payment could not be completed. You can try again.
				</Text>

				<View className="mt-8 w-full px-4">
					<TouchableOpacity
						onPress={() => {
							setPaymentConfirmed(null);
							setStep("choose-app");
						}}
						className="mb-3 rounded-2xl bg-emerald-500 py-5"
						style={{
							shadowColor: "#10B981",
							shadowOffset: { width: 0, height: 6 },
							shadowOpacity: 0.35,
							shadowRadius: 12,
							elevation: 8,
						}}
					>
						<Text className="text-center font-bold text-lg text-white">
							Try Again
						</Text>
					</TouchableOpacity>

					<TouchableOpacity
						onPress={() => router.replace("/(app)")}
						className={`rounded-2xl py-4 ${
							isDark ? "bg-gray-800" : "bg-gray-100"
						}`}
					>
						<Text
							className={`text-center font-semibold ${
								isDark ? "text-gray-300" : "text-gray-600"
							}`}
						>
							Go Home
						</Text>
					</TouchableOpacity>
				</View>
			</View>
		);
	};

	return (
		<Container>
			{/* Header */}
			<View
				className={`flex-row items-center justify-between border-b px-4 py-4 ${
					isDark ? "border-gray-800 bg-gray-900" : "border-gray-200 bg-white"
				}`}
			>
				<TouchableOpacity
					onPress={() => {
						if (step === "choose-app") {
							setStep("confirm");
						} else if (step === "result" && paymentConfirmed === null) {
							setStep("choose-app");
						} else {
							router.back();
						}
					}}
					className={`rounded-full p-2 ${
						isDark ? "bg-gray-800" : "bg-gray-100"
					}`}
				>
					<Feather
						name="arrow-left"
						size={20}
						color={isDark ? "#fff" : "#111827"}
					/>
				</TouchableOpacity>

				<Text
					className={`font-bold text-lg ${
						isDark ? "text-white" : "text-gray-900"
					}`}
				>
					{step === "confirm"
						? "Payment Details"
						: step === "choose-app"
							? "Choose UPI App"
							: step === "waiting"
								? "Processing..."
								: "Payment Status"}
				</Text>

				<View className="w-10" />
			</View>

			<KeyboardAvoidingView
				behavior={Platform.OS === "ios" ? "padding" : "height"}
				className="flex-1"
			>
				{step === "confirm" && renderConfirmStep()}
				{step === "choose-app" && renderChooseAppStep()}
				{step === "waiting" && renderWaitingStep()}
				{step === "result" && renderResultStep()}
			</KeyboardAvoidingView>
		</Container>
	);
}

// ─── Helper Components ───

function DetailRow({
	label,
	value,
	isDark,
	isLast = false,
}: {
	label: string;
	value: string;
	isDark: boolean;
	isLast?: boolean;
}) {
	return (
		<View
			className={`flex-row items-center justify-between py-3 ${
				!isLast
					? isDark
						? "border-gray-800 border-b"
						: "border-gray-200 border-b"
					: ""
			}`}
		>
			<Text className={`text-sm ${isDark ? "text-gray-400" : "text-gray-500"}`}>
				{label}
			</Text>
			<Text
				className={`font-medium text-sm ${
					isDark ? "text-white" : "text-gray-900"
				}`}
				numberOfLines={1}
				style={{ maxWidth: SCREEN_WIDTH * 0.5 }}
			>
				{value}
			</Text>
		</View>
	);
}
