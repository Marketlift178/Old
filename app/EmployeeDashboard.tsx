import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  FlatList,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { supabase } from "@/supabaseClient";
import EmployeeNavigationBar from "@/components/EmployeeNavigationBar";
import { Toast, useToast } from "../hooks/use-toast";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useRouter } from "expo-router";

interface Order {
  id: string;
  orderNumber: string;
  itemCount: number;
  time: string;
  status: "assigned" | "available" | "completed";
}

const EmployeeDashboard: React.FC = () => {
  const router = useRouter();
  const [assignedOrders, setAssignedOrders] = useState(1);
  const [completedToday, setCompletedToday] = useState(12);
  const [isOnline, setIsOnline] = useState(true);
  const [activeFilter, setActiveFilter] = useState<"assigned" | "available" | "all">("available");
  const [orders, setOrders] = useState<Order[]>([
    {
      id: "1",
      orderNumber: "ORD-005",
      itemCount: 4,
      time: "11:05am",
      status: "available",
    },
    {
      id: "2",
      orderNumber: "ORD-008",
      itemCount: 2,
      time: "11:15am",
      status: "available",
    },
  ]);
  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [showLogoutDialog, setShowLogoutDialog] = useState(false);
  const { ToastContainer } = useToast();

  useEffect(() => {
    fetchUserData();
    fetchOrders();
  }, []);

  const fetchUserData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserEmail(user.email || "");
        
        const { data: profile } = await supabase
          .from("profiles")
          .select("first_name, last_name")
          .eq("id", user.id)
          .single();
        
        if (profile?.first_name) {
          const fullName = profile.last_name 
            ? `${profile.first_name} ${profile.last_name}`.trim()
            : profile.first_name;
          setUserName(fullName);
        } else {
          // Fallback to email if no name exists
          setUserName(user.email || "Employee");
        }
      }
    } catch (error) {
      console.error("Error fetching user data:", error);
      setUserName(userEmail || "Employee");
    }
  };

  const fetchOrders = async () => {
    try {
      // Fetch today's orders
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date();
      endOfDay.setHours(23, 59, 59, 999);

      const { data: ordersData, error } = await supabase
        .from("orders")
        .select(`
          id,
          order_number,
          status,
          created_at,
          order_items (quantity)
        `)
        .gte("created_at", startOfDay.toISOString())
        .lte("created_at", endOfDay.toISOString());

      if (error) {
        console.error("Error fetching orders:", error);
        // Keep existing orders if fetch fails
        return;
      }

      // Process orders data
      const processedOrders = ordersData?.map((order: any) => ({
        id: order.id,
        orderNumber: order.order_number,
        itemCount: order.order_items?.reduce((sum: number, item: any) => sum + item.quantity, 0) || 0,
        time: new Date(order.created_at).toLocaleTimeString([], { 
          hour: '2-digit', 
          minute: '2-digit',
          hour12: true 
        }),
        status: order.status === "In Progress" ? "assigned" : 
                order.status === "Ready for Pickup" ? "available" : "completed",
      })) || [];

      // Only update if we have data, otherwise keep existing
      if (processedOrders.length > 0 || orders.length === 0) {
        setOrders(processedOrders);
        
        // Update counters
        setAssignedOrders(processedOrders.filter(o => o.status === "assigned").length);
        setCompletedToday(processedOrders.filter(o => o.status === "completed").length);
      }
    } catch (error) {
      console.error("Error fetching orders:", error);
      // Keep existing data on error
    }
  };

  const handleEndShift = () => {
    setIsOnline(false);
    Toast.show({
      type: "success",
      text1: "Shift ended successfully",
    });
  };

  const handleTakeOrder = (orderId: string) => {
    Toast.show({
      type: "success",
      text1: "Order taken successfully",
    });
    // Update order status to assigned
    setOrders(prev => prev.map(order => 
      order.id === orderId ? { ...order, status: "assigned" } : order
    ));
    setAssignedOrders(prev => prev + 1);
  };

  const handleLogoutConfirm = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        Toast.show({
          type: "error",
          text1: "Failed to logout",
        });
      } else {
        Toast.show({
          type: "success",
          text1: "Logged out successfully",
        });
        // Navigate to login screen after successful logout
        router.replace("/Login");
      }
    } catch (error) {
      console.error("Logout error:", error);
      Toast.show({
        type: "error",
        text1: "Logout failed",
      });
    }
    setShowLogoutDialog(false);
  };

  const filteredOrders = orders.filter(order => {
    if (activeFilter === "all") return true;
    return order.status === activeFilter;
  });

  const renderOrderItem = ({ item }: { item: Order }) => (
    <View style={styles.orderItem}>
      <View style={styles.orderLeft}>
        <Feather name="package" size={20} color="#f59e0b" />
        <View style={styles.orderInfo}>
          <Text style={styles.orderNumber}>{item.orderNumber}</Text>
          <Text style={styles.orderDetails}>
            {item.itemCount} items - {item.time}
          </Text>
        </View>
      </View>
      {item.status === "available" && (
        <TouchableOpacity
          style={styles.takeOrderButton}
          onPress={() => handleTakeOrder(item.id)}
        >
          <Text style={styles.takeOrderText}>Take Order</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContainer}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Employee Dashboard</Text>
            <Text style={styles.welcomeText}>Welcome back, {userName}</Text>
          </View>
          <TouchableOpacity style={styles.menuButton}>
            <Feather name="menu" size={24} color="#374151" />
          </TouchableOpacity>
        </View>

        {/* Summary Cards */}
        <View style={styles.summaryCards}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>Assigned Orders</Text>
            <Text style={styles.summaryNumber}>{assignedOrders}</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>Completed Today</Text>
            <Text style={styles.summaryNumber}>{completedToday}</Text>
          </View>
        </View>

        {/* Online Status Banner */}
        <View style={styles.onlineBanner}>
          <View style={styles.onlineLeft}>
            <Text style={styles.onlineText}>You're online</Text>
            <Text style={styles.readyText}>Ready to take orders</Text>
          </View>
          <TouchableOpacity
            style={styles.endShiftButton}
            onPress={handleEndShift}
          >
            <Text style={styles.endShiftText}>End Shift</Text>
          </TouchableOpacity>
        </View>

        {/* Recent Orders */}
        <View style={styles.recentOrders}>
          <Text style={styles.recentOrdersTitle}>Recent Orders</Text>
          
          {/* Filter Tabs */}
          <View style={styles.filterTabs}>
            <TouchableOpacity
              style={[
                styles.filterTab,
                activeFilter === "assigned" && styles.activeFilterTab,
              ]}
              onPress={() => setActiveFilter("assigned")}
            >
              <Text
                style={[
                  styles.filterTabText,
                  activeFilter === "assigned" && styles.activeFilterTabText,
                ]}
              >
                Assigned
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.filterTab,
                activeFilter === "available" && styles.activeFilterTab,
              ]}
              onPress={() => setActiveFilter("available")}
            >
              <Text
                style={[
                  styles.filterTabText,
                  activeFilter === "available" && styles.activeFilterTabText,
                ]}
              >
                Available
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.filterTab,
                activeFilter === "all" && styles.activeFilterTab,
              ]}
              onPress={() => setActiveFilter("all")}
            >
              <Text
                style={[
                  styles.filterTabText,
                  activeFilter === "all" && styles.activeFilterTabText,
                ]}
              >
                All
              </Text>
            </TouchableOpacity>
          </View>

          {/* Orders List */}
          <FlatList
            data={filteredOrders}
            renderItem={renderOrderItem}
            keyExtractor={(item) => item.id}
            showsVerticalScrollIndicator={false}
            style={styles.ordersList}
          />
        </View>
      </ScrollView>

      {/* Logout Confirmation Dialog */}
      <Dialog
        visible={showLogoutDialog}
        onClose={() => setShowLogoutDialog(false)}
        title="Confirm Logout"
        content={
          <View style={{ marginTop: 16 }}>
            <Text style={{ fontSize: 16, color: "#374151", textAlign: "center" }}>
              Are you sure you want to logout?
            </Text>
          </View>
        }
        actions={
          <View style={{ flexDirection: "row", gap: 12, marginTop: 16 }}>
            <Button
              onPress={() => setShowLogoutDialog(false)}
              style={{
                flex: 1,
                backgroundColor: "#6b7280",
                paddingVertical: 12,
                borderRadius: 8,
              }}
            >
              <Text style={{ color: "white", fontWeight: "600" }}>No</Text>
            </Button>
            <Button
              onPress={handleLogoutConfirm}
              style={{
                flex: 1,
                backgroundColor: "#dc2626",
                paddingVertical: 12,
                borderRadius: 8,
              }}
            >
              <Text style={{ color: "white", fontWeight: "600" }}>Yes</Text>
            </Button>
          </View>
        }
      />

      {/* Toast overlay */}
      <ToastContainer />

      {/* Bottom nav */}
      <EmployeeNavigationBar onLogoutPress={() => setShowLogoutDialog(true)} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f9f9f9",
  },
  scrollContainer: {
    flexGrow: 1,
    paddingBottom: 80,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#16a34a",
  },
  welcomeText: {
    fontSize: 16,
    color: "#6b7280",
    marginTop: 4,
  },
  menuButton: {
    padding: 8,
  },
  summaryCards: {
    flexDirection: "row",
    paddingHorizontal: 20,
    marginBottom: 16,
    gap: 12,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  summaryTitle: {
    fontSize: 14,
    color: "#6b7280",
    marginBottom: 8,
  },
  summaryNumber: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#374151",
  },
  onlineBanner: {
    backgroundColor: "#dcfce7",
    marginHorizontal: 20,
    padding: 16,
    borderRadius: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  onlineLeft: {
    flex: 1,
  },
  onlineText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#16a34a",
  },
  readyText: {
    fontSize: 14,
    color: "#6b7280",
    marginTop: 2,
  },
  endShiftButton: {
    backgroundColor: "#16a34a",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  endShiftText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 14,
  },
  recentOrders: {
    paddingHorizontal: 20,
  },
  recentOrdersTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#374151",
    marginBottom: 16,
  },
  filterTabs: {
    flexDirection: "row",
    backgroundColor: "#f3f4f6",
    borderRadius: 8,
    padding: 4,
    marginBottom: 16,
  },
  filterTab: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    alignItems: "center",
  },
  activeFilterTab: {
    backgroundColor: "#fff",
  },
  filterTabText: {
    fontSize: 14,
    color: "#6b7280",
    fontWeight: "500",
  },
  activeFilterTabText: {
    color: "#374151",
    fontWeight: "600",
  },
  ordersList: {
    maxHeight: 300,
  },
  orderItem: {
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  orderLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  orderInfo: {
    marginLeft: 12,
  },
  orderNumber: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#374151",
  },
  orderDetails: {
    fontSize: 14,
    color: "#6b7280",
    marginTop: 2,
  },
  takeOrderButton: {
    backgroundColor: "#16a34a",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  takeOrderText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 14,
  },
});

export default EmployeeDashboard;
