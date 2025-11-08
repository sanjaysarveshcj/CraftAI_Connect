import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sparkles } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { VoiceRecorder } from "@/components/VoiceRecorder";
import { ImageUpload } from "@/components/ImageUpload";

import { 
  User, 
  Camera, 
  MapPin, 
  Palette, 
  MessageSquare, 
  Package, 
  Clock,
  CheckCircle,
  DollarSign,
  Star,
  BookOpen,
  Play,
  ChevronRight,
  ExternalLink,
  Loader2,
  RefreshCw
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useArtisanStatus, useRegisterArtisan, useArtisanDashboard } from "@/hooks/useArtisans";
import { ArtisanMessagesPage } from "./ArtisanMessagesPage";
import { RoleGuard } from "./RoleGuard";

export const ArtisanPage = () => {
  return (
    <RoleGuard allowedRoles={['artisan']}>
      <ArtisanPageContent />
    </RoleGuard>
  );
};

const ArtisanPageContent = () => {
  const { user } = useAuth();
  const [showFullMessages, setShowFullMessages] = useState(false);

  // Project upload form state
  const [productForm, setProductForm] = useState({
    name: "",
    description: "",
    category: "Art",
    subcategory: "",
    imageFile: null,
    basePrice: "",
    currency: "USD",
    priceType: "fixed",
    dimensions: { length: "", width: "", height: "", unit: "cm" },
    weight: { value: "", unit: "kg" },
    materials: "",
    colors: "",
    finishes: "",
    isCustomizable: false,
    customOptions: "",
    estimatedTime: "",
    difficulty: "intermediate",
    techniques: "",
    tools: "",
    inStock: true,
    quantity: "1",
    isUnique: true,
    tags: "",
    isActive: true,
    isFeatured: false
  });

  const handleProductFormChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type, files, checked } = e.target as HTMLInputElement;
    if (type === "file" && files && files.length > 0) {
      setProductForm((prev) => ({ ...prev, imageFile: files[0] }));
    } else if (type === "checkbox") {
      setProductForm((prev) => ({ ...prev, [name]: checked }));
    } else {
      setProductForm((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleProductUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    const formData = new FormData();
    Object.entries(productForm).forEach(([key, value]) => {
      if (key === "imageFile" && value) {
        formData.append("image", value as File);
      } else if (typeof value === "object" && value !== null) {
        Object.entries(value).forEach(([subKey, subValue]) => {
          formData.append(`${key}.${subKey}`, subValue as string);
        });
      } else {
        formData.append(key, value as string);
      }
    });
    
    try {
      const res = await fetch("http://localhost:5001/api/products/upload", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) throw new Error("Upload failed");
      const data = await res.json();
      toast.success("Product uploaded successfully!");
    } catch (err) {
      console.error("Upload error:", err);
      toast.error("Failed to upload product");
    }

    setProductForm({
      name: "",
      description: "",
      category: "Art",
      subcategory: "",
      imageFile: null,
      basePrice: "",
      currency: "USD",
      priceType: "fixed",
      dimensions: { length: "", width: "", height: "", unit: "cm" },
      weight: { value: "", unit: "kg" },
      materials: "",
      colors: "",
      finishes: "",
      isCustomizable: false,
      customOptions: "",
      estimatedTime: "",
      difficulty: "intermediate",
      techniques: "",
      tools: "",
      inStock: true,
      quantity: "1",
      isUnique: true,
      tags: "",
      isActive: true,
      isFeatured: false
    });
  };
  
  // Check artisan registration status
  const { data: statusData, isLoading: statusLoading, error: statusError, refetch: refetchArtisanStatus } = useArtisanStatus();
  const registerMutation = useRegisterArtisan();
  const { data: dashboardData, isLoading: dashboardLoading } = useArtisanDashboard();

  const hasProfile = statusData?.data?.hasProfile;
  const isComplete = statusData?.data?.isComplete;

  // Image enhancement states
  
  const [images, setImages] = useState<string[]>([]);
  const [enhancedImages, setEnhancedImages] = useState<string[]>([]);
  const [enhancing, setEnhancing] = useState<{ [key: number]: boolean }>({});

  // Helper to normalize backend image URL
  const getEnhancedUrl = (path: string) => {
    if (!path) return "";
    const parts = path.split(/uploads[\\\/]/i);
    if (parts.length < 2) return "";
    return `http://localhost:5001/uploads/${parts[1].replace(/\\/g, "/")}`;
  };

  // Registration form state
  const [formData, setFormData] = useState({
    businessName: "",
    description: "",
    primaryCraft: "",
    specialties: "",
    yearsOfExperience: "",
    city: "",
    state: "",
    address: "",
    hourlyRate: "",
    phone: ""
  });

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.businessName || !formData.primaryCraft) {
      toast.error("Please fill in business name and primary craft");
      return;
    }

    const artisanData = {
      businessInfo: {
        businessName: formData.businessName,
        description: formData.description,
        yearsOfExperience: parseInt(formData.yearsOfExperience) || 0
      },
      skills: {
        primaryCraft: formData.primaryCraft,
        specialties: formData.specialties.split(',').map(s => s.trim()).filter(s => s)
      },
      location: {
        city: formData.city,
        state: formData.state,
        address: formData.address
      },
      pricing: {
        hourlyRate: parseFloat(formData.hourlyRate) || 0
      }
    };

    try {
      await registerMutation.mutateAsync(artisanData);
    } catch (error) {
      console.error('Registration error:', error);
    }
  };

  // Enhanced image handler
  const handleEnhanceImage = async (image: string, idx: number) => {
    // Get artisan ID from statusData - dynamically from database
    const artisanId = statusData?.data?.artisan?._id;
    
    console.log("=== 🎯 ENHANCEMENT DEBUG ===");
    console.log("Artisan ID from statusData:", artisanId);
    console.log("Artisan object:", statusData?.data?.artisan);
    console.log("Image URL:", image);
    console.log("Image index:", idx);
    
    if (!artisanId) {
      toast.error("No artisan profile found. Please complete your artisan registration first.");
      return;
    }

    // Validate MongoDB ID format
    if (artisanId.length !== 24) {
      console.error("❌ Invalid artisan ID format:", artisanId);
      toast.error("Invalid artisan profile ID");
      return;
    }

    setEnhancing((prev) => ({ ...prev, [idx]: true }));
    
    try {
      console.log("📤 Sending enhancement request for artisan:", artisanId);
      
      const res = await fetch(
        `http://localhost:5001/api/artisans/${artisanId}/enhance`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageUrl: image }),
        }
      );
      
      console.log("📥 Response status:", res.status);
      
      if (res.ok) {
        const data = await res.json();
        console.log("✅ Enhancement success:", data);
        setEnhancedImages((prev) => {
          const next = [...prev];
          next[idx] = data.paths.enhanced;
          return next;
        });
        toast.success("Image enhanced successfully!");
      } else {
        const errorData = await res.json();
        console.error("❌ Enhancement failed:", errorData);
        toast.error(`Enhancement failed: ${errorData.error}`);
      }
    } catch (err) {
      console.error("💥 Enhancement error:", err);
      toast.error("Failed to enhance image");
    } finally {
      setEnhancing((prev) => ({ ...prev, [idx]: false }));
    }
  };

  // Debug effect to monitor status data
  useEffect(() => {
    console.log("=== 🔄 ARTISAN STATUS UPDATED ===");
    console.log("statusData:", statusData);
    console.log("Artisan ID:", statusData?.data?.artisan?._id);
    console.log("Has profile:", statusData?.data?.hasProfile);
    console.log("Is complete:", statusData?.data?.isComplete);
  }, [statusData]);

  // Mock data
  const mockOrders = [
    {
      id: 1,
      customer: "Sarah Johnson",
      item: "Custom ceramic vase",
      status: "in-progress",
      amount: "$125",
      date: "2024-01-15",
      deadline: "2024-02-01",
    },
    {
      id: 2,
      customer: "Mike Davis",
      item: "Wooden jewelry box",
      status: "pending",
      amount: "$85",
      date: "2024-01-18",
      deadline: "2024-02-15",
    },
    {
      id: 3,
      customer: "Lisa Chen",
      item: "Hand-woven scarf",
      status: "completed",
      amount: "$95",
      date: "2024-01-10",
      deadline: "2024-01-25",
    },
  ];

  const mockTutorials = [
    {
      id: 1,
      title: "Ceramic Vase Making",
      description: "Learn to create a beautiful ceramic vase from clay to glazing",
      difficulty: "Intermediate",
      duration: "3-4 hours",
      steps: [
        "Prepare your clay by wedging to remove air bubbles",
        "Center the clay on the potter's wheel",
        "Open the clay using your thumbs or fingers",
        "Pull up the walls slowly and evenly",
        "Shape the vase form with steady pressure",
        "Trim the bottom when leather-hard",
        "Apply your chosen glaze after bisque firing",
        "Fire to cone 6 for final result"
      ],
      tags: ["ceramics", "pottery", "wheel throwing"]
    },
    // ... other mock tutorials
  ];

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case "Beginner": return "bg-green-100 text-green-800";
      case "Intermediate": return "bg-yellow-100 text-yellow-800";
      case "Advanced": return "bg-red-100 text-red-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "completed": return "bg-green-100 text-green-800";
      case "in-progress": return "bg-blue-100 text-blue-800";
      case "pending": return "bg-yellow-100 text-yellow-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "completed": return <CheckCircle className="h-4 w-4" />;
      case "in-progress": return <Clock className="h-4 w-4" />;
      case "pending": return <Package className="h-4 w-4" />;
      default: return <Package className="h-4 w-4" />;
    }
  };

  // Show loading state
  if (statusLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Loading your artisan profile...</p>
        </div>
      </div>
    );
  }

  // Show error state
  if (statusError) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-500 mb-4">Failed to load artisan profile</p>
          <Button onClick={() => window.location.reload()}>Retry</Button>
        </div>
      </div>
    );
  }

  // Show full messages if requested
  if (showFullMessages) {
    return <ArtisanMessagesPage />;
  }

  // Show registration form if no profile exists
  if (!hasProfile || !isComplete) {
    return (
      <div className="min-h-screen bg-gradient-warm p-4">
        <div className="max-w-2xl mx-auto">
          <Card className="bg-gradient-card border-0 shadow-card">
            <CardHeader className="text-center">
              <CardTitle className="text-2xl flex items-center justify-center mb-2">
                <Palette className="h-6 w-6 mr-2 text-primary" />
                Artisan Registration
              </CardTitle>
              <p className="text-muted-foreground">
                Complete your artisan profile to start showcasing your craft
              </p>
              {user && (
                <p className="text-sm text-muted-foreground">
                  Welcome, {user.name}! Let's set up your artisan profile.
                </p>
              )}
            </CardHeader>
            <CardContent>
              <form onSubmit={handleFormSubmit} className="space-y-6">
                {/* Business Information */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Business Information</h3>
                  
                  <div>
                    <Label htmlFor="businessName" className="flex items-center">
                      <Palette className="h-4 w-4 mr-2" />
                      Business Name *
                    </Label>
                    <Input
                      id="businessName"
                      value={formData.businessName}
                      onChange={(e) => setFormData(prev => ({ ...prev, businessName: e.target.value }))}
                      placeholder="Your craft business name"
                      required
                    />
                  </div>

                  <div>
                    <Label htmlFor="description">Business Description</Label>
                    <Textarea
                      id="description"
                      value={formData.description}
                      onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                      placeholder="Describe your craft business, specialties, and what makes you unique..."
                      rows={3}
                    />
                  </div>
                </div>

                {/* Craft Information */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Craft Information</h3>
                  
                  <div>
                    <Label htmlFor="primaryCraft" className="flex items-center">
                      <Palette className="h-4 w-4 mr-2" />
                      Primary Craft *
                    </Label>
                    <Input
                      id="primaryCraft"
                      value={formData.primaryCraft}
                      onChange={(e) => setFormData(prev => ({ ...prev, primaryCraft: e.target.value }))}
                      placeholder="e.g., Ceramics, Woodworking, Textiles, Jewelry"
                      required
                    />
                  </div>

                  <div>
                    <Label htmlFor="specialties">Specialties</Label>
                    <Input
                      id="specialties"
                      value={formData.specialties}
                      onChange={(e) => setFormData(prev => ({ ...prev, specialties: e.target.value }))}
                      placeholder="e.g., Pottery, Sculptures, Tableware (comma-separated)"
                    />
                  </div>

                  <div>
                    <Label htmlFor="yearsOfExperience">Years of Experience</Label>
                    <Input
                      id="yearsOfExperience"
                      type="number"
                      value={formData.yearsOfExperience}
                      onChange={(e) => setFormData(prev => ({ ...prev, yearsOfExperience: e.target.value }))}
                      placeholder="5"
                    />
                  </div>
                </div>

                {/* Location Information */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Location</h3>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="city" className="flex items-center">
                        <MapPin className="h-4 w-4 mr-2" />
                        City
                      </Label>
                      <Input
                        id="city"
                        value={formData.city}
                        onChange={(e) => setFormData(prev => ({ ...prev, city: e.target.value }))}
                        placeholder="Your city"
                      />
                    </div>
                    <div>
                      <Label htmlFor="state">State</Label>
                      <Input
                        id="state"
                        value={formData.state}
                        onChange={(e) => setFormData(prev => ({ ...prev, state: e.target.value }))}
                        placeholder="Your state"
                      />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="address">Workshop Address (Optional)</Label>
                    <Input
                      id="address"
                      value={formData.address}
                      onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
                      placeholder="Street address (for local pickup/visits)"
                    />
                  </div>
                </div>

                {/* Pricing Information */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Pricing</h3>
                  
                  <div>
                    <Label htmlFor="hourlyRate" className="flex items-center">
                      <DollarSign className="h-4 w-4 mr-2" />
                      Hourly Rate (Optional)
                    </Label>
                    <Input
                      id="hourlyRate"
                      type="number"
                      step="0.01"
                      value={formData.hourlyRate}
                      onChange={(e) => setFormData(prev => ({ ...prev, hourlyRate: e.target.value }))}
                      placeholder="50.00"
                    />
                  </div>
                </div>

                {/* Photo Upload Placeholder */}
                <div>
                  <Label className="flex items-center">
                    <Camera className="h-4 w-4 mr-2" />
                    Portfolio Photos (Coming Soon)
                  </Label>
                  <div className="border-2 border-dashed border-border rounded-lg p-8 text-center">
                    <Camera className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">
                      Photo upload feature will be available soon
                    </p>
                  </div>
                </div>

                <Button 
                  type="submit" 
                  className="w-full bg-gradient-primary border-0 shadow-primary"
                  disabled={registerMutation.isPending}
                >
                  {registerMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Creating Profile...
                    </>
                  ) : (
                    "Complete Registration"
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Show artisan dashboard for registered users
  return (
    <div className="min-h-screen bg-background p-4">
      <div className="max-w-6xl mx-auto">
        <div className="mb-6">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-bold text-foreground flex items-center">
                <Palette className="h-8 w-8 mr-3 text-primary" />
                Artisan Dashboard
              </h1>
              <p className="text-muted-foreground">
                Welcome back! Manage your profile, orders, and customer communications
              </p>
              {statusData?.data?.artisan && (
                <p className="text-sm text-muted-foreground mt-1">
                  {statusData.data.artisan.businessName} • {statusData.data.artisan.primaryCraft}
                </p>
              )}
            </div>
            <Button 
              onClick={() => refetchArtisanStatus()}
              variant="outline"
              size="sm"
              className="flex items-center gap-2"
            >
              <RefreshCw className="h-4 w-4" />
              Refresh Data
            </Button>
          </div>
        </div>

        <Tabs defaultValue="orders" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="orders" className="flex items-center">
              <Package className="h-4 w-4 mr-2" />
              Orders
            </TabsTrigger>
            <TabsTrigger value="chats" className="flex items-center">
              <MessageSquare className="h-4 w-4 mr-2" />
              Messages
            </TabsTrigger>
            <TabsTrigger value="product-upload" className="flex items-center">
              <Palette className="h-4 w-4 mr-2" />
              Product Upload
            </TabsTrigger>
            <TabsTrigger value="profile" className="flex items-center">
              <User className="h-4 w-4 mr-2" />
              Profile
            </TabsTrigger>
          </TabsList>

          <TabsContent value="orders">
            <div className="grid gap-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="bg-gradient-card border-0">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-muted-foreground">Total Orders</p>
                        <p className="text-2xl font-bold text-foreground">
                          {dashboardData?.data?.statistics?.orders?.total || 0}
                        </p>
                      </div>
                      <Package className="h-8 w-8 text-primary" />
                    </div>
                  </CardContent>
                </Card>
                <Card className="bg-gradient-card border-0">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-muted-foreground">This Month</p>
                        <p className="text-2xl font-bold text-foreground">
                          ${dashboardData?.data?.statistics?.revenue?.monthly || 0}
                        </p>
                      </div>
                      <DollarSign className="h-8 w-8 text-accent" />
                    </div>
                  </CardContent>
                </Card>
                <Card className="bg-gradient-card border-0">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-muted-foreground">Rating</p>
                        <p className="text-2xl font-bold text-foreground">
                          {dashboardData?.data?.artisan?.rating || 0}
                        </p>
                      </div>
                      <Star className="h-8 w-8 text-yellow-500" />
                    </div>
                  </CardContent>
                </Card>
              </div>

              <Card className="bg-gradient-card border-0">
                <CardHeader>
                  <CardTitle>Recent Orders</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {dashboardLoading ? (
                      <div className="text-center py-8">
                        <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" />
                        <p className="text-muted-foreground">Loading orders...</p>
                      </div>
                    ) : dashboardData?.data?.recentOrders?.length > 0 ? (
                      dashboardData.data.recentOrders.map((order: any) => (
                        <div key={order._id} className="flex items-center justify-between p-4 bg-card rounded-lg border">
                          <div className="flex items-start space-x-4">
                            <div className={`p-2 rounded-full ${getStatusColor(order.status)}`}>
                              {getStatusIcon(order.status)}
                            </div>
                            <div>
                              <h4 className="font-semibold text-foreground">
                                {order.items?.[0]?.product?.name || 'Custom Order'}
                              </h4>
                              <p className="text-sm text-muted-foreground">
                                Customer: {order.customer?.name || 'Unknown'}
                              </p>
                              <p className="text-sm text-muted-foreground">
                                Date: {new Date(order.createdAt).toLocaleDateString()}
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="font-semibold text-foreground">${order.totalAmount}</p>
                            <Badge className={getStatusColor(order.status)} variant="secondary">
                              {order.status}
                            </Badge>
                          </div>
                        </div>
                      ))
                    ) : (
                      mockOrders.map((order) => (
                        <div key={order.id} className="flex items-center justify-between p-4 bg-card rounded-lg border">
                          <div className="flex items-start space-x-4">
                            <div className={`p-2 rounded-full ${getStatusColor(order.status)}`}>
                              {getStatusIcon(order.status)}
                            </div>
                            <div>
                              <h4 className="font-semibold text-foreground">{order.item}</h4>
                              <p className="text-sm text-muted-foreground">Customer: {order.customer}</p>
                              <p className="text-sm text-muted-foreground">Due: {order.deadline}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="font-semibold text-foreground">{order.amount}</p>
                            <Badge className={getStatusColor(order.status)} variant="secondary">
                              {order.status}
                            </Badge>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="chats">
            <Card className="bg-gradient-card border-0">
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  Customer Messages
                  <Button 
                    onClick={() => setShowFullMessages(true)}
                    variant="outline"
                    size="sm"
                    className="ml-auto"
                  >
                    <ExternalLink className="h-4 w-4 mr-2" />
                    Open Full Messages
                  </Button>
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  Manage customer conversations and order requests
                </p>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="text-center py-8 text-muted-foreground">
                    <MessageSquare className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p className="text-lg font-medium mb-2">Customer Messages</p>
                    <p className="text-sm mb-4">
                      Manage all your customer conversations and order requests in one place
                    </p>
                    <Button 
                      onClick={() => setShowFullMessages(true)}
                      className="bg-gradient-primary"
                    >
                      <MessageSquare className="h-4 w-4 mr-2" />
                      Open Message Center
                    </Button>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
                    <div className="text-center p-4 bg-muted/20 rounded-lg">
                      <div className="text-2xl font-bold text-primary">0</div>
                      <div className="text-sm text-muted-foreground">Unread Messages</div>
                    </div>
                    <div className="text-center p-4 bg-muted/20 rounded-lg">
                      <div className="text-2xl font-bold text-amber-500">0</div>
                      <div className="text-sm text-muted-foreground">Pending Orders</div>
                    </div>
                    <div className="text-center p-4 bg-muted/20 rounded-lg">
                      <div className="text-2xl font-bold text-green-500">0</div>
                      <div className="text-sm text-muted-foreground">Active Conversations</div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="product-upload">
            <Card className="bg-gradient-card border-0">
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Palette className="h-5 w-5 mr-2 text-primary" />
                  Upload New Product
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  Fill in all product details to market your products to customers.
                </p>
              </CardHeader>
              <CardContent>
                <form className="space-y-4" onSubmit={handleProductUpload}>
                  {/* ... product form fields remain the same ... */}
                  <div>
                    <Label htmlFor="name">Product Name</Label>
                    <Input id="name" name="name" value={productForm.name} onChange={handleProductFormChange} required />
                  </div>
                  <div>
                    <Label htmlFor="description">Description</Label>
                    <Textarea id="description" name="description" value={productForm.description} onChange={handleProductFormChange} required />
                  </div>
                  {/* ... other form fields ... */}
                  <Button type="submit" className="bg-gradient-primary">Upload Product</Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="profile">
            <Card className="bg-gradient-card border-0">
              <CardHeader>
                <CardTitle>Profile Management</CardTitle>
                <p className="text-sm text-muted-foreground">
                  Update your artisan profile and portfolio
                </p>
              </CardHeader>
              <CardContent>
                {/* Profile Info Display */}
                {statusData?.data?.artisan && (
                  <div className="bg-muted/20 rounded-lg p-4 mb-6">
                    <h4 className="font-medium mb-2">Current Profile Info</h4>
                    <div className="text-sm text-muted-foreground space-y-1">
                      <p>Business: {statusData.data.artisan.businessName}</p>
                      <p>Craft: {statusData.data.artisan.primaryCraft}</p>
                      <p>Status: {statusData.data.artisan.isActive ? 'Active' : 'Inactive'}</p>
                      <p className="text-xs text-blue-600 mt-2">
                        Artisan ID: {statusData.data.artisan._id}
                      </p>
                    </div>
                  </div>
                )}

                {/* Voice Recorder Component */}
                <VoiceRecorder
                  productId={statusData?.data?.artisan?._id}
                  initialAudioUrl={statusData?.data?.artisan?.audioUrl}
                  initialTranscript={statusData?.data?.artisan?.transcript}
                  onAudioChange={(url, transcript, story) => {
                    console.log("Audio Updated:", url, transcript, story);
                  }}
                />

                <div className="pt-4 border-t border-amber-200">
                  <ImageUpload
                    productId={statusData?.data?.artisan?._id || "artisan-profile"}
                    initialImages={images}
                    onImagesChange={setImages}
                  />
                  {images.length > 0 && (
                    <div className="mt-4 space-y-6">
                      {images.map((image, idx) => (
                        <div key={idx} className="bg-gray-50 rounded-xl p-6">
                          <div className="flex justify-between items-center mb-4">
                            <h3 className="text-lg font-semibold text-amber-900">
                              Image {idx + 1}
                            </h3>
                            {!enhancedImages[idx] && (
                              <Button
                                onClick={() => handleEnhanceImage(image, idx)}
                                disabled={enhancing[idx]}
                                className="flex items-center gap-2 bg-amber-600 text-white hover:bg-amber-700"
                              >
                                <Sparkles className="w-4 h-4" />
                                {enhancing[idx] ? "Enhancing..." : "Enhance Image"}
                              </Button>
                            )}
                          </div>
                          
                          <div className="grid md:grid-cols-2 gap-6">
                            <div>
                              <h4 className="text-sm font-medium text-gray-700 mb-2">Original</h4>
                              <img
                                src={image}
                                alt={`Original ${idx + 1}`}
                                className="w-full h-64 object-cover rounded-lg border-2 border-gray-200"
                              />
                            </div>
                            
                            <div>
                              <h4 className="text-sm font-medium text-gray-700 mb-2">
                                {enhancedImages[idx] ? "Enhanced" : "Enhanced Preview"}
                              </h4>
                              {enhancedImages[idx] ? (
                                <img
                                  src={getEnhancedUrl(enhancedImages[idx])}
                                  alt={`Enhanced ${idx + 1}`}
                                  className="w-full h-64 object-cover rounded-lg border-2 border-green-500"
                                />
                              ) : (
                                <div className="w-full h-64 bg-gray-100 rounded-lg border-2 border-dashed border-gray-300 flex items-center justify-center">
                                  <div className="text-center text-gray-500">
                                    <Sparkles className="w-8 h-8 mx-auto mb-2 opacity-50" />
                                    <p>Click "Enhance Image" to see the improved version</p>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};