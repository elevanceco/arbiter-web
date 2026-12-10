"use client";

import * as React from "react";
import { format } from "date-fns";
import { Calendar as CalendarIcon, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "cn";

interface DateTimePickerProps {
  id?: string;
  label?: string;
  value?: Date;
  onChange: (date: Date | undefined) => void;
  disabled?: boolean;
  placeholder?: string;
}

export function DateTimePicker({
  id,
  label,
  value,
  onChange,
  disabled = false,
  placeholder = "Pick a date and time",
}: DateTimePickerProps) {
  const [open, setOpen] = React.useState(false);

  const timeValue = value ? format(value, "HH:mm") : "17:00";

  const handleDateSelect = (selectedDate: Date | undefined) => {
    if (!selectedDate) {
      onChange(undefined);
      return;
    }

    const [hours, minutes] = timeValue.split(":").map(Number);
    const updated = new Date(selectedDate);
    updated.setHours(hours || 0, minutes || 0, 0, 0);
    onChange(updated);
  };

  const handleTimeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = e.target.value;
    if (!newTime) return;

    const [hours, minutes] = newTime.split(":").map(Number);
    const baseDate = value ? new Date(value) : new Date();
    baseDate.setHours(hours || 0, minutes || 0, 0, 0);
    onChange(baseDate);
  };

  return (
    <div className="space-y-2">
      {label && <Label htmlFor={id}>{label}</Label>}

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              id={id}
              type="button"
              variant="outline"
              disabled={disabled}
              className={cn(
                "w-full justify-start text-left font-normal",
                !value && "text-muted-foreground",
              )}
            >
              <CalendarIcon className="mr-2 h-4 w-4 shrink-0" />
              {value ? (
                format(value, "PPP 'at' HH:mm")
              ) : (
                <span>{placeholder}</span>
              )}
            </Button>
          }
        />

        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            selected={value}
            onSelect={handleDateSelect}
            disabled={(date) =>
              date < new Date(new Date().setHours(0, 0, 0, 0))
            }
          />

          <div className="flex items-center justify-between gap-2 border-t border-border p-3">
            <Label
              htmlFor={`${id}-time`}
              className="flex items-center gap-1.5 text-xs text-muted-foreground"
            >
              <Clock className="h-3.5 w-3.5" />
              Time
            </Label>
            <Input
              id={`${id}-time`}
              type="time"
              value={timeValue}
              onChange={handleTimeChange}
              className="h-8 w-32"
            />
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
