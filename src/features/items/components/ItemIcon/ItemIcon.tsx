import React from 'react';
import { Item } from '../../types/Item';
import { ItemIconService } from '../../utils/ItemIconService';
import './ItemIcon.css';

interface ItemIconProps {
    item: Item;
    size?: number;
    className?: string;
}

export const ItemIcon: React.FC<ItemIconProps> = ({
    item,
    size = 30,
    className = ''
}) => {
    const getIconContent = () => {
        // Get the icon from the ItemIconService (which handles both custom images and generated icons)
        const iconSrc = ItemIconService.getItemIcon(item);

        if (iconSrc) {
            return (
                <img
                    src={iconSrc}
                    alt={item.name}
                    width={size}
                    height={size}
                    className="item-custom-image"
                />
            );
        }

        // Fallback to category-based color if no icon is available
        return (
            <div
                className="item-icon-fallback"
                style={{
                    width: size,
                    height: size,
                    backgroundColor: getCategoryColor(item.category),
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: '4px',
                    color: 'white',
                    fontSize: `${size * 0.4}px`,
                    fontWeight: 'bold'
                }}
            >
                {item.name.charAt(0).toUpperCase()}
            </div>
        );
    };

    const getCategoryColor = (category: string): string => {
        const colors = {
            'Weapon': '#8B4513',
            'Armor': '#708090',
            'Food': '#228B22'
        };
        return colors[category as keyof typeof colors] || '#696969';
    };

    return (
        <span
            className={`item-icon item-icon--${item.category.toLowerCase()} ${className}`}
            title={item.name}
            style={{ width: size, height: size }}
        >
            {getIconContent()}
        </span>
    );
};
