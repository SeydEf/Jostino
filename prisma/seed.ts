import "dotenv/config";
import {
  AttributeFieldType,
  Prisma,
  PrismaClient,
  RoleCode,
} from "@prisma/client";
import { normalizeIranianMobile } from "../src/lib/validation/iran";

interface SeedAttribute {
  key: string;
  title: string;
  fieldType: AttributeFieldType;
  isRequired: boolean;
  displayOrder: number;
  importanceWeight: number;
  description?: string;
  validationConfig?: Prisma.InputJsonValue;
  defaultValue?: Prisma.InputJsonValue;
  options?: Array<{ value: string; label: string; displayOrder: number }>;
}

interface SeedCategory {
  slug: string;
  name: string;
  description: string;
  iconName: string;
  displayOrder: number;
  subcategories: Array<{ slug: string; name: string; displayOrder: number }>;
  attributes: SeedAttribute[];
}

const prisma = new PrismaClient();

export const SYSTEM_PERMISSIONS = [
  { code: "requests.create", nameFa: "ثبت درخواست کالا", module: "requests" },
  { code: "requests.read.own", nameFa: "مشاهده درخواست‌های خود", module: "requests" },
  { code: "requests.read.all", nameFa: "مشاهده تمام درخواست‌ها", module: "requests" },
  { code: "requests.assign", nameFa: "تخصیص درخواست به کارشناس", module: "requests" },
  { code: "requests.manage", nameFa: "تغییر وضعیت و مدیریت درخواست‌ها", module: "requests" },
  { code: "offers.read.own", nameFa: "مشاهده پیشنهادهای درخواست خود", module: "offers" },
  { code: "offers.manage", nameFa: "ثبت و ویرایش پیشنهادها", module: "offers" },
  { code: "offers.select", nameFa: "انتخاب پیشنهاد", module: "offers" },
  { code: "orders.read.own", nameFa: "مشاهده سفارش‌های خود", module: "orders" },
  { code: "orders.read.all", nameFa: "مشاهده تمام سفارش‌ها", module: "orders" },
  { code: "orders.manage", nameFa: "مدیریت وضعیت سفارش‌ها و ارسال", module: "orders" },
  { code: "payments.create", nameFa: "انجام پرداخت", module: "payments" },
  { code: "payments.manage", nameFa: "مدیریت پرداخت‌ها و بازپرداخت", module: "payments" },
  { code: "catalog.manage", nameFa: "مدیریت دسته‌بندی‌ها و فرمساز پویا", module: "catalog" },
  { code: "users.read", nameFa: "مشاهده لیست کاربران", module: "users" },
  { code: "users.manage", nameFa: "مدیریت و مسدودسازی کاربران", module: "users" },
  { code: "roles.manage", nameFa: "مدیریت نقش‌ها و دسترسی‌ها", module: "users" },
  { code: "support.own", nameFa: "گفتگو با پشتیبانی", module: "support" },
  { code: "support.manage", nameFa: "پاسخگویی به تیکت‌ها و گفتگوهای پشتیبانی", module: "support" },
  { code: "reporting.view", nameFa: "مشاهده گزارش‌ها و داشبورد مدیریت", module: "reporting" },
  { code: "settings.manage", nameFa: "مدیریت تنظیمات سیستم و درگاه‌ها", module: "settings" },
  { code: "audit.view", nameFa: "مشاهده گزارش رخدادها (Audit Log)", module: "audit" },
] as const;

const ROLE_DEFINITIONS: Array<{
  code: RoleCode;
  nameFa: string;
  description: string;
  permissions: string[];
}> = [
  {
    code: RoleCode.CUSTOMER,
    nameFa: "مشتری",
    description: "کاربر عادی پلتفرم جهت ثبت درخواست، مقایسه پیشنهاد و خرید",
    permissions: [
      "requests.create",
      "requests.read.own",
      "offers.read.own",
      "offers.select",
      "orders.read.own",
      "payments.create",
      "support.own",
    ],
  },
  {
    code: RoleCode.OPERATOR,
    nameFa: "کارشناس تأمین",
    description: "بررسی درخواست‌ها، تأمین کالا و ثبت پیشنهادهای خرید",
    permissions: [
      "requests.read.all",
      "requests.manage",
      "offers.manage",
      "orders.read.all",
      "orders.manage",
      "support.manage",
      "reporting.view",
    ],
  },
  {
    code: RoleCode.SUPPORT,
    nameFa: "پشتیبان",
    description: "پاسخگویی به مشتریان و پیگیری وضعیت درخواست‌ها و سفارش‌ها",
    permissions: [
      "requests.read.all",
      "orders.read.all",
      "users.read",
      "support.manage",
    ],
  },
  {
    code: RoleCode.ADMIN,
    nameFa: "مدیر",
    description: "مدیریت کامل درخواست‌ها، پیشنهادها، سفارش‌ها، کاتالوگ و کاربران",
    permissions: [
      "requests.read.all",
      "requests.assign",
      "requests.manage",
      "offers.manage",
      "orders.read.all",
      "orders.manage",
      "payments.manage",
      "catalog.manage",
      "users.read",
      "users.manage",
      "support.manage",
      "reporting.view",
      "settings.manage",
      "audit.view",
    ],
  },
  {
    code: RoleCode.SUPER_ADMIN,
    nameFa: "مدیر کل",
    description: "دسترسی کامل به تمام بخش‌ها، نقش‌ها و تنظیمات حساس سیستم",
    permissions: SYSTEM_PERMISSIONS.map((p) => p.code),
  },
];

export async function seedDatabase(client: PrismaClient = prisma) {
  // 1. Permissions
  for (const perm of SYSTEM_PERMISSIONS) {
    await client.permission.upsert({
      where: { code: perm.code },
      update: { nameFa: perm.nameFa, module: perm.module },
      create: perm,
    });
  }

  const allPermissions = await client.permission.findMany();
  const permByCode = new Map(allPermissions.map((p) => [p.code, p.id]));

  // 2. Roles & RolePermissions
  const roleMap = new Map<RoleCode, string>();
  for (const roleDef of ROLE_DEFINITIONS) {
    const role = await client.role.upsert({
      where: { code: roleDef.code },
      update: { nameFa: roleDef.nameFa, description: roleDef.description },
      create: {
        code: roleDef.code,
        nameFa: roleDef.nameFa,
        description: roleDef.description,
        isSystem: true,
      },
    });
    roleMap.set(roleDef.code, role.id);

    for (const permCode of roleDef.permissions) {
      const permissionId = permByCode.get(permCode);
      if (!permissionId) continue;
      await client.rolePermission.upsert({
        where: {
          roleId_permissionId: { roleId: role.id, permissionId },
        },
        update: {},
        create: { roleId: role.id, permissionId },
      });
    }
  }

  // 3. Super Admin Bootstrap
  const rawAdminPhone = process.env.SEED_ADMIN_PHONE ?? "09120000001";
  const adminPhone = normalizeIranianMobile(rawAdminPhone) ?? "09120000001";
  const adminName = process.env.SEED_ADMIN_NAME ?? "مدیر کل جستینو";

  const adminUser = await client.user.upsert({
    where: { phone: adminPhone },
    update: { fullName: adminName, isActive: true },
    create: {
      phone: adminPhone,
      fullName: adminName,
      isActive: true,
    },
  });

  const superAdminRoleId = roleMap.get(RoleCode.SUPER_ADMIN)!;
  await client.userRole.upsert({
    where: {
      userId_roleId: { userId: adminUser.id, roleId: superAdminRoleId },
    },
    update: {},
    create: {
      userId: adminUser.id,
      roleId: superAdminRoleId,
    },
  });

  // 4. Initial 4 Categories + Dynamic Attributes
  const categoriesData: SeedCategory[] = [
    {
      slug: "computer-digital",
      name: "لوازم کامپیوتر و تجهیزات دیجیتال",
      description: "لپ‌تاپ، قطعات سخت‌افزاری، تجهیزات شبکه، موبایل و لوازم جانبی",
      iconName: "Laptop",
      displayOrder: 1,
      subcategories: [
        { slug: "laptops", name: "لپ‌تاپ و اولترابوک", displayOrder: 1 },
        { slug: "pc-hardware", name: "قطعات سخت‌افزاری کامپیوتر", displayOrder: 2 },
        { slug: "network-gear", name: "تجهیزات شبکه و سرور", displayOrder: 3 },
      ],
      attributes: [
        {
          key: "brand",
          title: "برند موردنظر",
          fieldType: AttributeFieldType.TEXT,
          isRequired: false,
          displayOrder: 1,
          importanceWeight: 4,
          description: "در صورت حساسیت به برند خاص وارد کنید (مثلاً ASUS, Apple, Cisco)",
        },
        {
          key: "condition_preference",
          title: "وضعیت سلامت کالا",
          fieldType: AttributeFieldType.RADIO,
          isRequired: true,
          displayOrder: 2,
          importanceWeight: 5,
          defaultValue: "new",
          options: [
            { value: "new", label: "کاملاً نو و آکبند", displayOrder: 1 },
            { value: "open_box", label: "اوپن‌باکس / در حد نو", displayOrder: 2 },
            { value: "used", label: "کارکرده تمیز (اقتصادی)", displayOrder: 3 },
          ],
        },
        {
          key: "warranty_required",
          title: "نیاز به گارانتی معتبر داخلی",
          fieldType: AttributeFieldType.BOOLEAN,
          isRequired: true,
          displayOrder: 3,
          importanceWeight: 3,
          defaultValue: true,
        },
        {
          key: "model_code",
          title: "مدل یا پارت‌نامبر دقیق",
          fieldType: AttributeFieldType.TEXT,
          isRequired: false,
          displayOrder: 4,
          importanceWeight: 5,
        },
      ],
    },
    {
      slug: "auto-parts",
      name: "قطعات و لوازم خودرو",
      description: "قطعات موتوری، بدنه، جلوبندی، لوازم مصرفی و آپشن‌های خودرویی",
      iconName: "Car",
      displayOrder: 2,
      subcategories: [
        { slug: "engine-parts", name: "قطعات موتوری و فنی", displayOrder: 1 },
        { slug: "body-lights", name: "بدنه، چراغ و آینه", displayOrder: 2 },
      ],
      attributes: [
        {
          key: "car_model",
          title: "نام و تیپ خودرو",
          fieldType: AttributeFieldType.TEXT,
          isRequired: true,
          displayOrder: 1,
          importanceWeight: 5,
          description: "مثال: هیوندای سانتافه 2017 یا پژو 207 اتومات",
        },
        {
          key: "car_year",
          title: "سال ساخت خودرو",
          fieldType: AttributeFieldType.NUMBER,
          isRequired: true,
          displayOrder: 2,
          importanceWeight: 4,
          validationConfig: { min: 1360, max: 2030 },
        },
        {
          key: "part_number",
          title: "شماره فنی یا VIN",
          fieldType: AttributeFieldType.TEXT,
          isRequired: false,
          displayOrder: 3,
          importanceWeight: 5,
        },
        {
          key: "part_origin",
          title: "اصالت قطعه",
          fieldType: AttributeFieldType.SELECT,
          isRequired: true,
          displayOrder: 4,
          importanceWeight: 5,
          options: [
            { value: "genuine", label: "اصلی شرکتی (Genuine / OEM)", displayOrder: 1 },
            { value: "aftermarket_high", label: "افترمارکت درجه‌یک", displayOrder: 2 },
            { value: "stock_used", label: "استوک اصلی", displayOrder: 3 },
          ],
        },
      ],
    },
    {
      slug: "medical-equipment",
      name: "کالاها و تجهیزات پزشکی",
      description: "تجهیزات مطب و کلینیک، ابزار تشخیصی، مراقبت خانگی و مصرفی پزشکی",
      iconName: "Stethoscope",
      displayOrder: 3,
      subcategories: [
        { slug: "home-care", name: "تجهیزات مراقبت خانگی", displayOrder: 1 },
        { slug: "clinic-devices", name: "تجهیزات کلینیکی و مطب", displayOrder: 2 },
      ],
      attributes: [
        {
          key: "country_of_origin",
          title: "کشور سازنده موردنظر",
          fieldType: AttributeFieldType.TEXT,
          isRequired: false,
          displayOrder: 1,
          importanceWeight: 3,
        },
        {
          key: "imed_required",
          title: "الزام دارای مجوز آیمد / لیبل اصالت",
          fieldType: AttributeFieldType.BOOLEAN,
          isRequired: true,
          displayOrder: 2,
          importanceWeight: 5,
          defaultValue: true,
        },
        {
          key: "calibration_needed",
          title: "نیاز به برگه کالیبراسیون",
          fieldType: AttributeFieldType.BOOLEAN,
          isRequired: false,
          displayOrder: 3,
          importanceWeight: 3,
          defaultValue: false,
        },
      ],
    },
    {
      slug: "electrical-equipment",
      name: "لوازم و تجهیزات برقی",
      description: "تجهیزات صنعتی برق، ابزارآلات برقی، تابلو برق، UPS و اینورتر",
      iconName: "Zap",
      displayOrder: 4,
      subcategories: [
        { slug: "industrial-electric", name: "برق صنعتی و اتوماسیون", displayOrder: 1 },
        { slug: "ups-power", name: "یو‌پی‌اس، استابلایزر و باتری", displayOrder: 2 },
      ],
      attributes: [
        {
          key: "voltage_rating",
          title: "ولتاژ کاری",
          fieldType: AttributeFieldType.SELECT,
          isRequired: true,
          displayOrder: 1,
          importanceWeight: 5,
          options: [
            { value: "220v_single", label: "تک‌فاز ۲۲۰ ولت", displayOrder: 1 },
            { value: "380v_three", label: "سه‌فاز ۳۸۰ ولت", displayOrder: 2 },
            { value: "dc_low", label: "DC (۱۲ / ۲۴ / ۴۸ ولت)", displayOrder: 3 },
          ],
        },
        {
          key: "power_watts",
          title: "توان یا آمپراژ موردنیاز",
          fieldType: AttributeFieldType.TEXT,
          isRequired: false,
          displayOrder: 2,
          importanceWeight: 4,
        },
      ],
    },
  ];

  for (const catData of categoriesData) {
    const category = await client.category.upsert({
      where: { slug: catData.slug },
      update: {
        name: catData.name,
        description: catData.description,
        iconName: catData.iconName,
        displayOrder: catData.displayOrder,
        isActive: true,
      },
      create: {
        slug: catData.slug,
        name: catData.name,
        description: catData.description,
        iconName: catData.iconName,
        displayOrder: catData.displayOrder,
        isActive: true,
      },
    });

    for (const sub of catData.subcategories) {
      await client.category.upsert({
        where: { slug: sub.slug },
        update: {
          parentId: category.id,
          name: sub.name,
          displayOrder: sub.displayOrder,
          isActive: true,
        },
        create: {
          parentId: category.id,
          slug: sub.slug,
          name: sub.name,
          displayOrder: sub.displayOrder,
          isActive: true,
        },
      });
    }

    for (const attr of catData.attributes) {
      const savedAttr = await client.categoryAttribute.upsert({
        where: {
          categoryId_key: { categoryId: category.id, key: attr.key },
        },
        update: {
          title: attr.title,
          description: attr.description ?? null,
          fieldType: attr.fieldType,
          isRequired: attr.isRequired,
          displayOrder: attr.displayOrder,
          importanceWeight: attr.importanceWeight,
          validationConfig: attr.validationConfig ?? undefined,
          defaultValue: attr.defaultValue ?? undefined,
          isActive: true,
        },
        create: {
          categoryId: category.id,
          key: attr.key,
          title: attr.title,
          description: attr.description ?? null,
          fieldType: attr.fieldType,
          isRequired: attr.isRequired,
          displayOrder: attr.displayOrder,
          importanceWeight: attr.importanceWeight,
          validationConfig: attr.validationConfig ?? undefined,
          defaultValue: attr.defaultValue ?? undefined,
          isActive: true,
        },
      });

      if (attr.options) {
        for (const opt of attr.options) {
          await client.attributeOption.upsert({
            where: {
              attributeId_value: { attributeId: savedAttr.id, value: opt.value },
            },
            update: {
              label: opt.label,
              displayOrder: opt.displayOrder,
              isActive: true,
            },
            create: {
              attributeId: savedAttr.id,
              value: opt.value,
              label: opt.label,
              displayOrder: opt.displayOrder,
              isActive: true,
            },
          });
        }
      }
    }
  }

  // 5. Default Pickup Location
  const existingLocation = await client.deliveryLocation.findFirst({
    where: { name: "دفتر مرکزی تهران (تحویل حضوری)" },
  });
  if (!existingLocation) {
    await client.deliveryLocation.create({
      data: {
        name: "دفتر مرکزی تهران (تحویل حضوری)",
        province: "تهران",
        city: "تهران",
        address: "تهران، خیابان ولیعصر، بالاتر از میدان ونک، پلاک ۱۲۰، طبقه ۲",
        workingHours: "شنبه تا چهارشنبه ۹:۰۰ تا ۱۷:۳۰ | پنج‌شنبه‌ها ۹:۰۰ تا ۱۳:۳۰",
        phone: "02188000000",
        instructions: "لطفاً هنگام مراجعه کد تحویل سفارش و کارت ملی همراه داشته باشید.",
        requiresPickupCode: true,
        isActive: true,
      },
    });
  }

  // 6. Default System Settings
  const defaultSettings = [
    {
      key: "payment.gateways.mock.enabled",
      valueJson: true,
      group: "payments",
      description: "فعال‌سازی درگاه پرداخت آزمایشی (محیط توسعه و تست)",
      isSecret: false,
    },
    {
      key: "payment.gateways.zarinpal.enabled",
      valueJson: false,
      group: "payments",
      description: "فعال‌سازی درگاه پرداخت زرین‌پال",
      isSecret: false,
    },
    {
      key: "auth.otp.ttl_seconds",
      valueJson: 120,
      group: "auth",
      description: "مدت اعتبار کد تأیید پیامکی (ثانیه)",
      isSecret: false,
    },
    {
      key: "auth.otp.resend_cooldown_seconds",
      valueJson: 60,
      group: "auth",
      description: "فاصله زمانی مجاز برای ارسال مجدد کد تأیید (ثانیه)",
      isSecret: false,
    },
    {
      key: "requests.deadline_reminder_hours",
      valueJson: 48,
      group: "requests",
      description: "زمان ارسال اعلان نزدیک شدن به مهلت درخواست (ساعت)",
      isSecret: false,
    },
  ];

  for (const setting of defaultSettings) {
    await client.systemSetting.upsert({
      where: { key: setting.key },
      update: {},
      create: setting,
    });
  }
}

async function main() {
  await seedDatabase();
  console.info("Jostino database seeded successfully.");
}

if (require.main === module) {
  main()
    .catch((error) => {
      console.error("Failed to seed database:", error);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
