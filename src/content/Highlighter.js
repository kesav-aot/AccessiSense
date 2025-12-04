export const highlightIssues = (issues) => {
    // Remove existing highlights
    document.querySelectorAll('.accessisense-highlight').forEach(el => el.remove());

    issues.forEach(issue => {
        issue.nodes.forEach(node => {
            const element = document.querySelector(node.target[0]);
            if (element) {
                const rect = element.getBoundingClientRect();
                const overlay = document.createElement('div');
                overlay.className = 'accessisense-highlight';

                // Base styles
                overlay.style.position = 'absolute';
                overlay.style.top = `${rect.top + window.scrollY}px`;
                overlay.style.left = `${rect.left + window.scrollX}px`;
                overlay.style.width = `${rect.width}px`;
                overlay.style.height = `${rect.height}px`;
                overlay.style.zIndex = '99999';
                overlay.style.pointerEvents = 'none'; // Allow clicking through
                overlay.style.borderRadius = '4px';
                overlay.style.transition = 'all 0.3s ease-in-out';

                // Impact-based styling
                let color = '#ef4444'; // red-500
                let bgColor = 'rgba(239, 68, 68, 0.1)';

                if (issue.impact === 'serious') {
                    color = '#f97316'; // orange-500
                    bgColor = 'rgba(249, 115, 22, 0.1)';
                } else if (issue.impact === 'moderate') {
                    color = '#eab308'; // yellow-500
                    bgColor = 'rgba(234, 179, 8, 0.1)';
                }

                overlay.style.border = `2px solid ${color}`;
                overlay.style.backgroundColor = bgColor;
                overlay.style.boxShadow = `0 0 0 0 ${color}00`;

                // Animation
                overlay.animate([
                    { transform: 'scale(0.95)', opacity: 0 },
                    { transform: 'scale(1)', opacity: 1 }
                ], {
                    duration: 300,
                    easing: 'cubic-bezier(0.4, 0, 0.2, 1)'
                });

                // Pulse effect on creation
                const pulse = document.createElement('div');
                pulse.style.position = 'absolute';
                pulse.style.inset = '-4px';
                pulse.style.border = `2px solid ${color}`;
                pulse.style.borderRadius = '6px';
                pulse.style.opacity = '0';
                pulse.animate([
                    { transform: 'scale(1)', opacity: 0.5 },
                    { transform: 'scale(1.1)', opacity: 0 }
                ], {
                    duration: 1000,
                    iterations: 1
                });
                overlay.appendChild(pulse);

                document.body.appendChild(overlay);
            }
        });
    });
};

export const clearHighlights = () => {
    document.querySelectorAll('.accessisense-highlight').forEach(el => {
        el.style.opacity = '0';
        el.style.transform = 'scale(0.95)';
        setTimeout(() => el.remove(), 300);
    });
};
