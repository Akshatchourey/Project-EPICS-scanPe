import { Feather } from "@expo/vector-icons";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Linking from "expo-linking";
import { router } from "expo-router";
import { useState } from "react";
import { Alert, Dimensions, Text, TouchableOpacity, View } from "react-native";

import { Container } from "@/components/container";
import { useColorScheme } from "@/lib/theme-provider";
import { parseUpiUrl } from "@/lib/upi-utils";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const SCANNER_SIZE = SCREEN_WIDTH * 0.7;

export default function ScanScreen() {
	const { colorScheme } = useColorScheme();
	const isDark = colorScheme === "dark";
	const [permission, requestPermission] = useCameraPermissions();
	const [scanned, setScanned] = useState(false);
	const [scannedData, setScannedData] = useState<string | null>(null);
	const [flashOn, setFlashOn] = useState(false);

	const handleBarCodeScanned = async ({
		data,
	}: {
		type: string;
		data: string;
	}) => {
		if (scanned) return;
		setScanned(true);
		setScannedData(data);

		// Check if it's a UPI link
		if (data.startsWith("upi://")) {
			const parsedUpi = parseUpiUrl(data);
			if (parsedUpi) {
				router.push({
					pathname: "/(app)/payment",
					params: { upiData: JSON.stringify(parsedUpi) },
				});
				// Resetting so we can scan again later when coming back
				setTimeout(resetScanner, 500);
			} else {
				Alert.alert(
					"Invalid QR Code",
					"The scanned QR code does not appear to be a valid UPI payment code.",
					[{ text: "OK", onPress: resetScanner }],
				);
			}
		} else if (data.startsWith("http://") || data.startsWith("https://")) {
			Alert.alert("Link Detected", data, [
				{
					text: "Open",
					onPress: async () => {
						await Linking.openURL(data);
						resetScanner();
					},
				},
				{
					text: "Cancel",
					style: "cancel",
					onPress: resetScanner,
				},
			]);
		} else {
			Alert.alert("QR Code Scanned", data, [
				{ text: "OK", onPress: resetScanner },
			]);
		}
	};

	const resetScanner = () => {
		setScanned(false);
		setScannedData(null);
	};

	// Permission not yet determined
	if (!permission) {
		return (
			<Container>
				<View className="flex-1 items-center justify-center p-6">
					<Text
						className={`text-center ${isDark ? "text-gray-400" : "text-gray-500"}`}
					>
						Loading camera...
					</Text>
				</View>
			</Container>
		);
	}

	// Permission denied
	if (!permission.granted) {
		return (
			<Container>
				<View className="flex-1 items-center justify-center p-6">
					<View
						className={`mb-6 rounded-full p-6 ${isDark ? "bg-gray-800" : "bg-gray-100"}`}
					>
						<Feather
							name="camera-off"
							size={48}
							color={isDark ? "#6B7280" : "#9CA3AF"}
						/>
					</View>
					<Text
						className={`mb-2 text-center font-bold text-2xl ${isDark ? "text-white" : "text-gray-900"}`}
					>
						Camera Access Needed
					</Text>
					<Text
						className={`mb-8 text-center text-base leading-6 ${isDark ? "text-gray-400" : "text-gray-500"}`}
					>
						To scan QR codes and make payments, scanPe needs access to your
						camera.
					</Text>
					<TouchableOpacity
						onPress={requestPermission}
						className="rounded-xl bg-emerald-500 px-8 py-4"
						style={{
							shadowColor: "#10B981",
							shadowOffset: { width: 0, height: 4 },
							shadowOpacity: 0.3,
							shadowRadius: 8,
							elevation: 5,
						}}
					>
						<Text className="font-bold text-base text-white">
							Grant Camera Access
						</Text>
					</TouchableOpacity>
				</View>
			</Container>
		);
	}

	// Permission granted — show scanner
	return (
		<View className="flex-1" style={{ backgroundColor: "#000" }}>
			<CameraView
				style={{ flex: 1 }}
				facing="back"
				enableTorch={flashOn}
				barcodeScannerSettings={{
					barcodeTypes: ["qr"],
				}}
				onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
			>
				{/* Top overlay */}
				<View
					style={{
						flex: 1,
						backgroundColor: "rgba(0,0,0,0.6)",
						justifyContent: "flex-end",
						alignItems: "center",
						paddingBottom: 24,
					}}
				>
					<Text
						style={{
							color: "#fff",
							fontSize: 22,
							fontWeight: "bold",
						}}
					>
						Scan QR Code
					</Text>
					<Text
						style={{
							color: "rgba(255,255,255,0.7)",
							fontSize: 14,
							marginTop: 8,
						}}
					>
						Align QR code within the frame
					</Text>
				</View>

				{/* Scanner frame row */}
				<View style={{ flexDirection: "row", height: SCANNER_SIZE }}>
					<View
						style={{
							flex: 1,
							backgroundColor: "rgba(0,0,0,0.6)",
						}}
					/>
					<View
						style={{
							width: SCANNER_SIZE,
							height: SCANNER_SIZE,
							position: "relative",
						}}
					>
						{/* Corner markers */}
						<View
							style={{
								position: "absolute",
								top: 0,
								left: 0,
								width: 40,
								height: 40,
								borderTopWidth: 4,
								borderLeftWidth: 4,
								borderColor: "#10B981",
								borderTopLeftRadius: 12,
							}}
						/>
						<View
							style={{
								position: "absolute",
								top: 0,
								right: 0,
								width: 40,
								height: 40,
								borderTopWidth: 4,
								borderRightWidth: 4,
								borderColor: "#10B981",
								borderTopRightRadius: 12,
							}}
						/>
						<View
							style={{
								position: "absolute",
								bottom: 0,
								left: 0,
								width: 40,
								height: 40,
								borderBottomWidth: 4,
								borderLeftWidth: 4,
								borderColor: "#10B981",
								borderBottomLeftRadius: 12,
							}}
						/>
						<View
							style={{
								position: "absolute",
								bottom: 0,
								right: 0,
								width: 40,
								height: 40,
								borderBottomWidth: 4,
								borderRightWidth: 4,
								borderColor: "#10B981",
								borderBottomRightRadius: 12,
							}}
						/>
					</View>
					<View
						style={{
							flex: 1,
							backgroundColor: "rgba(0,0,0,0.6)",
						}}
					/>
				</View>

				{/* Bottom overlay with controls */}
				<View
					style={{
						flex: 1,
						backgroundColor: "rgba(0,0,0,0.6)",
						alignItems: "center",
						justifyContent: "flex-start",
						paddingTop: 40,
					}}
				>
					<View
						style={{
							flexDirection: "row",
							alignItems: "center",
							gap: 32,
						}}
					>
						{/* Flash toggle */}
						<TouchableOpacity
							onPress={() => setFlashOn(!flashOn)}
							style={{
								width: 56,
								height: 56,
								borderRadius: 28,
								backgroundColor: flashOn ? "#10B981" : "rgba(255,255,255,0.2)",
								justifyContent: "center",
								alignItems: "center",
							}}
						>
							<Feather
								name={flashOn ? "zap" : "zap-off"}
								size={24}
								color="#fff"
							/>
						</TouchableOpacity>

						{/* Scan again button */}
						{scanned && (
							<TouchableOpacity
								onPress={resetScanner}
								style={{
									width: 56,
									height: 56,
									borderRadius: 28,
									backgroundColor: "#10B981",
									justifyContent: "center",
									alignItems: "center",
								}}
							>
								<Feather name="refresh-cw" size={24} color="#fff" />
							</TouchableOpacity>
						)}
					</View>

					{scannedData && (
						<View
							style={{
								marginTop: 24,
								backgroundColor: "rgba(255,255,255,0.15)",
								borderRadius: 12,
								paddingHorizontal: 20,
								paddingVertical: 12,
								maxWidth: SCREEN_WIDTH - 48,
							}}
						>
							<Text
								style={{
									color: "rgba(255,255,255,0.6)",
									fontSize: 12,
									marginBottom: 4,
								}}
							>
								Last Scanned:
							</Text>
							<Text style={{ color: "#fff", fontSize: 14 }} numberOfLines={2}>
								{scannedData}
							</Text>
						</View>
					)}
				</View>
			</CameraView>
		</View>
	);
}
